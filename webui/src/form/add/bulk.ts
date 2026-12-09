import type { System } from "../../core/kinds/system";
import { ipNumber, ipText } from "./addresses";
import {
  hasField,
  isCamera,
  isGbt,
  isRtsp,
  modelSchema,
  ownAddress,
  withModel,
  withVendor,
  type Device,
} from "./device";
import type { PlanRow } from "./store";

/** Из чего складывают название. */
export const NAMES = [
  "default",
  "type-model-ip",
  "type-model",
  "type-ip",
  "vendor-model-ip",
  "vendor-model",
  "model-ip",
] as const;
export type NameTemplate = (typeof NAMES)[number];
/** Что задать отмеченным строкам; пусто — не менять. */
export interface Bulk {
  login: string;
  password: string;
  vendor: string;
  model: string;
  name: NameTemplate | "";
  /** Адреса и ID — по порядку от первого */
  firstIp: string;
  firstId: string;
  server: string;
  archive: string;
  record: Device["record"] | "";
  schedule: string;
  folder: string;
  lat: string;
  lon: string;
  azimuth: string;
}
export const NO_BULK: Bulk = {
  login: "",
  password: "",
  vendor: "",
  model: "",
  name: "",
  firstIp: "",
  firstId: "",
  server: "",
  archive: "",
  record: "",
  schedule: "",
  folder: "",
  lat: "",
  lon: "",
  azimuth: "",
};
/** Значение «Не задано» у архива и папки, «Авто» у ID: пустое значит «не менять» */
export const NONE = "-";

export const badIp = ({ firstIp }: Bulk) => firstIp.trim() !== "" && ipNumber(firstIp) === null;
export const badId = ({ firstId }: Bulk) =>
  firstId !== NONE && firstId.trim() !== "" && !/^\w*\d$/.test(firstId.trim());

interface World {
  system: Pick<System, "kinds" | "can">;
  /** Хранилище доступно серверу */
  reaches: (serverId: string, archive: string) => boolean;
  /** ID, которые нельзя давать: они у других строк */
  busy: ReadonlySet<string>;
  /** Название вида устройства */
  type: (d: Device) => string;
}
/** Почему первый адрес строке не подходит. */
export function ipSkip({ system }: Pick<World, "system">, { source, device: d }: PlanRow) {
  if (source === "net") return "skipIp";
  if (ownAddress(system, d)) return "skipOwn";
  if (!hasField(modelSchema(system, d), "ip")) return "skipNoIp";
  return isRtsp(system, d) || isGbt(system, d) ? "quiet" : null;
}

/** Новые значения строк: по id строки. */
export function bulkRows(rows: readonly PlanRow[], bulk: Bulk, world: World): ReadonlyMap<string, Partial<PlanRow>> {
  const ids = idsFrom(bulk.firstId.trim(), rows.length, world.busy);
  let next = ipNumber(bulk.firstIp);
  return new Map(
    rows.map((row, i) => {
      const serverId = bulk.server || row.serverId;
      let device = typed(world, { ...row.device, ...(ids && { identifier: ids[i] ?? "" }) }, bulk);
      // Адрес найденного в сети известен: консоль его не меняет
      if (next !== null && !ipSkip(world, { ...row, device })) device = { ...device, ip: ipText(next++) };
      if (bulk.name) device = { ...device, name: nameOf(world, device, bulk.name) };
      return [row.id, { serverId, device: recorded(world, device, bulk, serverId) }];
    }),
  );
}

function nameOf(world: World, d: Device, template: NameTemplate): string {
  if (template === "default") return "";
  const parts = template.split("-");
  const words = [
    parts.includes("type") && world.type(d),
    parts.includes("vendor") && d.vendor,
    parts.includes("model") && d.model,
    parts.includes("ip") && d.ip && `(${d.ip})`,
  ];
  return words.filter(Boolean).join(" ");
}

function typed({ system }: World, d: Device, bulk: Bulk): Device {
  let next = bulk.vendor ? withVendor(system, d, bulk.vendor, d.model) : d;
  if (bulk.model) next = withModel(system, next, bulk.model);
  const camera = isCamera(system, d.kind);
  const keys = ["login", "password", ...(camera ? (["lat", "lon", "azimuth"] as const) : [])] as const;
  return {
    ...next,
    ...(bulk.firstId === NONE && { identifier: "" }),
    ...(camera && bulk.folder && { folder: bulk.folder === NONE ? "" : bulk.folder }),
    ...Object.fromEntries(keys.flatMap((key) => (bulk[key] ? [[key, bulk[key]]] : []))),
  };
}

function recorded({ system, reaches }: World, d: Device, bulk: Bulk, serverId: string): Device {
  if (!isCamera(system, d.kind)) return d;
  if (bulk.archive === NONE) return { ...d, archive: "", record: "none" };
  const wanted = bulk.archive || d.archive;
  // Хранилище другого сервера этой камере не подходит
  const archive = wanted && reaches(serverId, wanted) ? wanted : reaches(serverId, d.archive) ? d.archive : "";
  if (!archive) return { ...d, archive: "", record: "none" };
  const record = bulk.record || (d.archive ? d.record : "motion");
  return { ...d, archive, record, schedule: bulk.schedule || d.schedule };
}

function idsFrom(first: string, n: number, busy: ReadonlySet<string>): string[] | null {
  const [, prefix = "", digits] = /^(.*?)(\d+)$/.exec(first) ?? [];
  if (digits === undefined) return null;
  const out: string[] = [];
  for (let i = Number(digits); out.length < n; i++) {
    const id = prefix + (digits.startsWith("0") ? String(i).padStart(digits.length, "0") : String(i));
    if (!busy.has(id)) out.push(id);
  }
  return out;
}
