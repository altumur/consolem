import type { MessageKey } from "../../core/i18n/languages";
import type { System } from "../../core/kinds/system";
import { ipNumber } from "./addresses";
import {
  HUB,
  hasField,
  inputsOf,
  isCamera,
  isGbt,
  isRtsp,
  knownVendor,
  lacksLogin,
  modelSchema,
  modelsOf,
  plainAddress,
  channelsOf,
  rtspUrls,
  tooManyUrls,
  vendorsOf,
  type Device,
} from "./device";
import { parseGbt } from "./gbt";

export interface Issue {
  /** С ошибкой устройство не добавить; иначе это предупреждение */
  bad: boolean;
  key: MessageKey;
  values?: Record<string, string>;
  /** К какому полю */
  field?: keyof Device;
}
type Kinds = Pick<System, "kinds" | "can">;
const err = (key: MessageKey, field?: keyof Device, values?: Record<string, string>): Issue => ({
  bad: true,
  key,
  ...(field && { field }),
  ...(values && { values }),
});
const warn = (key: MessageKey): Issue => ({ bad: false, key });

const GEO = { lat: 90, lon: 180, azimuth: 360 } as const;
const badNumber = (text: string, max: number, min: number) => {
  const n = Number(text.replace(",", "."));
  return text.trim() !== "" && !(n >= min && n <= max);
};
const isHost = (text: string) => /[a-z]/i.test(text) && /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/i.test(text);

/** Неверно введённое: пустое поле — ещё не ошибка. */
export function typoIssues(system: Kinds, d: Device): Issue[] {
  const out: Issue[] = [];
  const ip = d.ip.trim();
  const camera = isCamera(system, d.kind);
  if (ip && plainAddress(system, d) && ipNumber(ip) === null && (camera || !isHost(ip)))
    out.push(err(camera ? "add.err.ip" : "add.err.host", "ip"));
  if (isGbt(system, d) && ip) {
    const address = parseGbt(ip);
    if ("error" in address) out.push(err(`add.err.gbt.${address.error}`, "ip"));
  }
  if (hasField(modelSchema(system, d), "port") && (!/^\d*$/.test(d.port) || badNumber(d.port, 65535, 1)))
    out.push(err("add.err.port", "port"));
  if (d.identifier.trim() && !/^[A-Za-z0-9_]{1,50}$/.test(d.identifier.trim()))
    out.push(err("add.err.identifier", "identifier"));
  if (isRtsp(system, d) && channelsOf(system, d) < 2 && tooManyUrls(d)) out.push(err("add.err.rtspMany", "rtsp"));
  for (const key of ["lat", "lon", "azimuth"] as const)
    if (badNumber(d[key], GEO[key], key === "azimuth" ? 0 : -GEO[key])) out.push(err(`add.err.${key}`, key));
  return out;
}

/** Чего устройству не хватает, чтобы уйти в план. */
export function lackIssues(system: Kinds, d: Device): Issue[] {
  const schema = modelSchema(system, d);
  if (!d.vendor.trim()) return [err("add.err.vendor", "vendor")];
  if (isRtsp(system, d)) return channelsOf(system, d) < 2 && !rtspUrls(d).length ? [err("add.err.rtsp", "rtsp")] : [];
  const out: Issue[] = [];
  const typed = d.kind === HUB || isCamera(system, d.kind);
  if (typed && !d.model.trim()) out.push(err("add.err.model", "model"));
  if (typed && !d.ip.trim() && hasField(schema, "ip") && !inputsOf(system, d)) out.push(err("add.err.noIp", "ip"));
  if (hasField(schema, "port") && hasField(schema, "ip") && !d.port.trim()) out.push(err("add.err.port", "port"));
  return out;
}

interface PlanFacts {
  /** Серверы без связи */
  offline: ReadonlySet<string>;
  schedules: ReadonlySet<string>;
  /** Адреса, занятые устройствами системы: ip:port */
  taken: ReadonlySet<string>;
}
interface Row {
  id: string;
  device: Device;
  serverId: string;
}
export const addressOf = (d: Device) => (d.ip.trim() ? `${d.ip.trim()}:${d.port || "80"}` : "");

/** Ошибки и предупреждения строк плана. */
export function planIssues(system: Kinds, rows: readonly Row[], facts: PlanFacts): ReadonlyMap<string, Issue[]> {
  const addresses = new Set<string>();
  // Устройства GB/T одного сервера подключает только один SIP-сервер
  const sips = new Map<string, Set<string>>();
  for (const { device, serverId } of rows) {
    const address = isGbt(system, device) ? parseGbt(device.ip) : null;
    if (address && "sip" in address)
      sips.set(serverId, new Set(sips.get(serverId)).add(`${address.sip}|${device.port}`));
  }
  const ids = new Map<string, number>();
  for (const { device } of rows) {
    const own = device.identifier.trim();
    ids.set(own, (ids.get(own) ?? 0) + 1);
  }
  return new Map(
    rows.map(({ id, device: d, serverId }) => {
      const out = [...lackIssues(system, d), ...typoIssues(system, d)];
      const camera = isCamera(system, d.kind) && !isRtsp(system, d);
      const vendors = vendorsOf(system, d.kind);
      if (camera && d.vendor && vendors.length && !knownVendor(vendors, d.vendor))
        out.push(err("add.err.vendorUnknown", "vendor"));
      if (facts.offline.has(serverId)) out.push(err("add.err.offline"));
      if (d.archive && d.record === "sched" && !facts.schedules.has(d.schedule))
        out.push(err("add.err.schedule", "schedule"));
      const own = d.identifier.trim();
      if (own && (ids.get(own) ?? 0) > 1) out.push(err("add.err.identifierTwice", "identifier", { id: own }));
      const address = addressOf(d);
      const key = plainAddress(system, d) ? address : `${serverId}|${address}`;
      if (address && addresses.has(key)) out.push(err("add.err.addressTwice", "ip"));
      else if (address && facts.taken.has(address)) out.push(err("add.err.addressTaken", "ip"));
      addresses.add(key);
      const twoSips = (sips.get(serverId)?.size ?? 0) > 1 && isGbt(system, d);
      return [id, out.length ? out : [...(twoSips ? [warn("add.warn.sip")] : []), ...warnings(system, d)]];
    }),
  );
}

function warnings(system: Kinds, d: Device): Issue[] {
  const out: Issue[] = [];
  const lacks = lacksLogin(system, d);
  if (lacks) out.push(warn(`add.warn.${lacks}`));
  if (!isCamera(system, d.kind)) return out;
  const models = modelsOf(system, d.kind, d.vendor);
  if (!isRtsp(system, d) && models.length && !models.includes(d.model)) out.push(warn("add.warn.model"));
  if (!d.archive) out.push(warn("add.warn.archive"));
  return out;
}
