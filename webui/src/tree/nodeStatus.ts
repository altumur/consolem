import type { TreeNode, Unit } from "../core/api/gen/contract.schemas";

export type Fault = "auth" | "conn" | "drv";
interface NodeStatus {
  off: boolean;
  /** Значок в колонке статуса */
  mark: Fault | "license" | null;
  /** Красный крестик на значке домена и сервера */
  lost: "domain" | "server" | null;
}
const isFault = (f: string | undefined): f is Fault => f === "auth" || f === "conn" || f === "drv";

/** Что строка дерева говорит о состоянии объекта. */
export function nodeStatus({ kind, implements: profiles, unit }: TreeNode): NodeStatus {
  // Нераспределённый сервер ещё не в домене: связи от него не ждут
  const offline = unit?.status?.link === "offline" && unit.brief?.["allocated"] !== false;
  if (profiles?.includes("core.domain/1")) return { off: false, mark: null, lost: offline ? "domain" : null };
  if (profiles?.includes("vms.server/1")) return { off: false, mark: null, lost: offline ? "server" : null };
  const { fault, licenseExceeded } = unit?.status?.observed ?? {};
  if (licenseExceeded) return { off: false, mark: "license", lost: null };
  const enabled = unit?.brief?.["enabled"];
  const off = enabled === false;
  const watched = kind === "ipsrv" || enabled !== undefined;
  return { off, mark: watched && offline && !off ? (isFault(fault) ? fault : "conn") : null, lost: null };
}

/** Подходит ли объект под выбранное состояние: run, nosignal, «nosignal:auth», off, license. */
export function hasStatus(node: TreeNode, status: string): boolean {
  const { off, mark, lost } = nodeStatus(node);
  const place = node.implements?.some((p) => p === "core.domain/1" || p === "vms.server/1");
  // Значка нет и у объекта без переключателя, а сигнала нет и у него
  const silent = place ? lost !== null : node.unit?.status?.link === "offline";
  const state = mark === "license" ? mark : off ? "off" : silent ? "nosignal" : "run";
  const [want, fault] = status.split(":");
  return state === want && (!fault || mark === fault);
}

/** Короткий номер; пусто — его нет. */
export function shortOf({ unit }: TreeNode, full?: Unit): string {
  // У шага пути нет данных объекта: номер — из полной записи
  const short = unit?.brief?.["short"] ?? full?.properties["short"];
  return typeof short === "string" || typeof short === "number" ? String(short) : "";
}
/** Камеру выключило правило: об этом знает полная запись. */
export const isRuleOff = (unit: Unit | undefined) => typeof unit?.status?.observed?.["disabledByRuleId"] === "string";
/** «1. Главный вход»: короткий номер перед именем. */
export const nodeTitle = (node: TreeNode, short = shortOf(node)): string =>
  short.trim() ? `${short}. ${node.name}` : node.name;
