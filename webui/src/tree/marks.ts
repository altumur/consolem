import { groupPlace } from "../core/units/group";
import { kindOfRow } from "./detectors/kindRows";
import type { NodeRow, Row } from "./rows";

/** Строка «Сетевые хранилища» сервера: щелчок открывает его хранилища, стрелки её минуют, как в старой. */
export const NETWORK_GROUP = /^asnet:(.+)$/;
/** Открывает карточку. Остальные строки-группы только раскрываются. */
export const canOpen = ({ node }: NodeRow) =>
  !node.group || groupPlace(node.id) !== null || kindOfRow(node.id) !== undefined;
export const canPick = (row: Row): row is NodeRow => row.type === "node" && !row.node.group;

/** Отмеченные вместе с новыми, не больше предела. */
export function marked(was: ReadonlySet<string>, uids: readonly string[], on: boolean, max: number) {
  const ids = new Set(was);
  for (const uid of uids)
    if (!on) ids.delete(uid);
    else if (ids.size < max) ids.add(uid);
  return { ids, over: on && uids.some((uid) => !ids.has(uid)) };
}

/** Shift+щелчок: строки от опорной до этой. */
export function rowsBetween(rows: readonly Row[], anchor: string, row: NodeRow): NodeRow[] {
  const from = rows.findIndex((r) => r.key === anchor);
  const to = rows.indexOf(row);
  const start = from < 0 ? to : from;
  return rows.slice(Math.min(start, to), Math.max(start, to) + 1).filter(canPick);
}

/** Строки внутри строки: идут за ней, пока уровень больше. */
export function rowsInside(rows: readonly Row[], row: Row): Row[] {
  const at = rows.indexOf(row) + 1;
  const end = rows.findIndex((r, i) => i >= at && r.level <= row.level);
  return rows.slice(at, end < 0 ? undefined : end);
}

export type Mark = "on" | "part" | "off";
export function markOf(uids: readonly string[], ids: ReadonlySet<string>): Mark {
  const n = uids.filter((uid) => ids.has(uid)).length;
  return n && n === uids.length ? "on" : n ? "part" : "off";
}
