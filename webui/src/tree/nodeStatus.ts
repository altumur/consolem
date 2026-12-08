import type { TreeNode } from "../core/api/gen/contract.schemas";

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
  const offline = unit?.status?.link === "offline";
  if (profiles?.includes("core.domain/1")) return { off: false, mark: null, lost: offline ? "domain" : null };
  if (profiles?.includes("vms.server/1")) return { off: false, mark: null, lost: offline ? "server" : null };
  const { fault, licenseExceeded } = unit?.status?.observed ?? {};
  if (licenseExceeded) return { off: false, mark: "license", lost: null };
  const enabled = unit?.brief?.["enabled"];
  const off = enabled === false;
  const watched = kind === "ipsrv" || enabled !== undefined;
  return { off, mark: watched && offline && !off ? (isFault(fault) ? fault : "conn") : null, lost: null };
}

/** Короткий номер; пусто — его нет. */
export function shortOf({ unit }: TreeNode): string {
  const short = unit?.brief?.["short"];
  return typeof short === "string" || typeof short === "number" ? String(short) : "";
}
/** «1. Главный вход»: короткий номер перед именем. */
export const nodeTitle = (node: TreeNode, short = shortOf(node)): string =>
  short.trim() ? `${short}. ${node.name}` : node.name;
