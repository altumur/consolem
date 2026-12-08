import type { System } from "../../core/kinds/system";
import { ipNumber, ipText } from "./addresses";
import { isCamera, withModel, withVendor, type Device } from "./device";
import type { PlanRow } from "./store";

/** Что задать отмеченным строкам; пусто — не менять. */
export interface Bulk {
  login: string;
  password: string;
  vendor: string;
  model: string;
  name: string;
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
/** Значение «Без архива»: пустое значит «не менять» */
export const NO_ARCHIVE = "-";

/** Неверное начало счёта: адрес — не адрес, ID не кончается цифрой. */
export const badStart = ({ firstIp, firstId }: Bulk) =>
  (firstIp.trim() !== "" && ipNumber(firstIp) === null) || (firstId.trim() !== "" && !/^\w*\d$/.test(firstId.trim()));

interface World {
  system: Pick<System, "kinds" | "can">;
  /** Хранилище доступно серверу */
  reaches: (serverId: string, archive: string) => boolean;
  /** ID, которые нельзя давать: они у других строк */
  busy: ReadonlySet<string>;
}
/** Новые значения строк: по id строки. */
export function bulkRows(rows: readonly PlanRow[], bulk: Bulk, world: World): ReadonlyMap<string, Partial<PlanRow>> {
  const ids = idsFrom(bulk.firstId.trim(), rows.length, world.busy);
  const start = ipNumber(bulk.firstIp);
  // Адрес найденного в сети известен: консоль его не меняет
  const movable = rows.filter((r) => r.source !== "net");
  return new Map(
    rows.map((row, i) => {
      const at = movable.indexOf(row);
      const ip = start !== null && at >= 0 ? { ip: ipText(start + at) } : {};
      const serverId = bulk.server || row.serverId;
      const device = typed(world, { ...row.device, ...ip, ...(ids && { identifier: ids[i] ?? "" }) }, bulk);
      return [row.id, { serverId, device: recorded(world, device, bulk, serverId) }];
    }),
  );
}

function typed({ system }: World, d: Device, bulk: Bulk): Device {
  let next = bulk.vendor ? withVendor(system, d, bulk.vendor) : d;
  if (bulk.model) next = withModel(system, next, bulk.model);
  const plain = ["login", "password", "name", "folder"] as const;
  const geo = isCamera(system, d.kind) ? (["lat", "lon", "azimuth"] as const) : [];
  return {
    ...next,
    ...Object.fromEntries([...plain, ...geo].flatMap((key) => (bulk[key] ? [[key, bulk[key]]] : []))),
  };
}

function recorded({ system, reaches }: World, d: Device, bulk: Bulk, serverId: string): Device {
  if (!isCamera(system, d.kind)) return d;
  if (bulk.archive === NO_ARCHIVE) return { ...d, archive: "", record: "none" };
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
    const id = prefix + String(i).padStart(digits.length, "0");
    if (!busy.has(id)) out.push(id);
  }
  return out;
}
