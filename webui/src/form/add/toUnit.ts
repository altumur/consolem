import type { UnitCreate } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import { asFields } from "../schema";
import {
  channelModel,
  channelsOf,
  channelUrl,
  HUB,
  inputsOf,
  isCamera,
  isGbt,
  isRtsp,
  lacksLogin,
  modelFields,
  modelSchema,
  hasField,
  rtspUrls,
  type Device,
  type Values,
} from "./device";

interface Place {
  serverId: string;
  domainId: string;
  candidateId?: string | undefined;
}
interface Names {
  channel: (n: number) => string;
  input: (n: number) => string;
  stream: (n: number) => string;
}
type Kinds = Pick<System, "kinds" | "can">;

/** Строка плана → объект для POST /units. */
export function toUnit(system: Kinds, d: Device, { serverId, domainId, candidateId }: Place, names: Names): UnitCreate {
  const channels = channelsOf(system, d);
  const inputs = inputsOf(system, d);
  const place = {
    domainId,
    ...(d.name.trim() && { name: d.name.trim() }),
    ...(d.folder && { folders: [d.folder] }),
    ...(candidateId && { candidateId }),
  };
  const own = { ...connection(system, d), serverId: serverId || undefined };
  if (inputs || channels > 1 || d.kind === HUB) {
    const properties = {
      ...own,
      subtype: inputs ? "io" : hubType(d),
      ...(isRtsp(system, d) && { model: channelModel(channels) }),
    };
    const children = inputs
      ? range(inputs).map((n): UnitCreate => ({ kind: "sensor", name: names.input(n), properties: {} }))
      : d.kind === HUB
        ? []
        : range(channels).map((n) => channelCamera(system, d, n, names));
    return {
      kind: HUB,
      ...place,
      properties: known(system, HUB, properties),
      ...(children.length && { children }),
    };
  }
  const camera = isCamera(system, d.kind);
  const children = camera ? [...detector(system, d), ...extraStreams(system, d, names)] : [];
  return {
    kind: d.kind,
    ...place,
    properties: known(system, d.kind, {
      ...own,
      ...(camera && { ...modelValues(system, d), ...recording(d), rtspUrl: rtsp(system, d)[0] }),
    }),
    ...(children.length && { children }),
  };
}

/** Вид IP-сервера говорит модель. */
function hubType({ vendor, model }: Device): string {
  if (/^moxa$/i.test(vendor.trim()) || /\bE1214\b/i.test(model)) return "io";
  if (/\bsip\b/i.test(`${vendor} ${model}`)) return "sip";
  return /\bE1210\b|микрофон/i.test(model) ? "mic" : "nvr";
}

function connection(system: Kinds, d: Device): Values {
  const schema = modelSchema(system, d);
  const typed = (name: "ip" | "login" | "password" | "identifier" | "short") =>
    hasField(schema, name) && d[name].trim() ? d[name].trim() : undefined;
  const number = (text: string) => (text.trim() === "" ? undefined : Number(text.replace(",", ".")));
  const secret = !isGbt(system, d);
  const address = !isRtsp(system, d) && hasField(schema, "ip");
  return {
    vendor: d.vendor,
    model: d.model || undefined,
    ip: address ? typed("ip") : undefined,
    port: address && hasField(schema, "port") ? number(d.port) : undefined,
    mac: d.mac || undefined,
    login: secret ? typed("login") : undefined,
    // Пароль уходит как введён: пробел по краям — его часть
    password: secret && hasField(schema, "password") ? d.password || undefined : undefined,
    identifier: typed("identifier"),
    short: typed("short"),
    lat: number(d.lat),
    lon: number(d.lon),
    azimuth: number(d.azimuth),
    enabled: lacksLogin(system, d) ? false : undefined,
    streamsMode: d.send && !isRtsp(system, d) ? "console" : undefined,
    configMode: d.config === "current" ? undefined : d.config,
    templateId: d.config === "template" ? d.template : undefined,
  };
}

const recording = (d: Device): Values =>
  d.archive
    ? {
        archiveId: d.archive,
        recordMode: d.record,
        recordScheduleId: d.record === "sched" ? d.schedule : undefined,
      }
    : { recordMode: "none" };

const modelValues = (system: Kinds, d: Device): Values =>
  Object.fromEntries(
    modelFields(system, d)
      .filter(([, p]) => !p["x-transient"])
      .map(([name, p]) => [name, d.values[name] ?? p.default]),
  );
const rtsp = (system: Kinds, d: Device) => (isRtsp(system, d) ? rtspUrls(d) : []);

function channelCamera(system: Kinds, d: Device, n: number, names: Names): UnitCreate {
  const detectors = detector(system, d);
  return {
    kind: d.kind,
    name: names.channel(n),
    properties: known(system, d.kind, {
      ...recording(d),
      short: d.short.trim() ? `${d.short.trim()}.${n}` : String(n),
      ...(isRtsp(system, d)
        ? { rtspUrl: channelUrl(d, n) || undefined }
        : { vendor: d.vendor, videoChannel: n, ...modelValues(system, d) }),
    }),
    ...(detectors.length && { children: detectors }),
  };
}

/** Запись по движению: без детектора писать нечему. */
function detector(system: Kinds, d: Device): UnitCreate[] {
  if (!d.archive || d.record !== "motion") return [];
  const kind = [...system.kinds.values()].find(
    (k) => isOf(system, k.kind, "vms.detector/1") && k.createParents?.includes(d.kind),
  );
  return kind ? [{ kind: kind.kind, properties: { detectorKind: "motion" } }] : [];
}

function extraStreams(system: Kinds, d: Device, names: Names): UnitCreate[] {
  const kind = [...system.kinds.values()].find(
    (k) => isOf(system, k.kind, "vms.stream/1") && k.createParents?.includes(d.kind),
  );
  if (!kind) return [];
  return rtsp(system, d)
    .slice(1)
    .map((rtspUrl, i) => ({ kind: kind.kind, name: names.stream(i + 2), properties: { rtspUrl } }));
}

/** Только то, что знает схема вида: лишнее сервер не примет. */
function known({ kinds }: Kinds, kind: string, values: Values): Record<string, unknown> {
  const { properties = {} } = asFields(kinds.get(kind)?.schema);
  return Object.fromEntries(Object.entries(values).filter(([name, v]) => v !== undefined && name in properties));
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
