import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { NodeRow, Row } from "./rows";

/** Отмеченные в дереве объекты: uid. */
interface Selection {
  ids: ReadonlySet<string>;
  /** Строка, от которой считает Shift */
  anchor: string | null;
}
export const selection = createStore<Selection>(() => ({ ids: new Set(), anchor: null }));
export const useSelection = <T>(pick: (s: Selection) => T): T => useStore(selection, pick);

const canPick = (row: Row): row is NodeRow => row.type === "node" && !row.node.group;

export function clearSelection() {
  selection.setState({ ids: new Set(), anchor: null });
}

/** Ctrl+щелчок: сам объект, без содержимого. */
export function toggle(row: NodeRow) {
  if (!canPick(row)) return;
  const ids = new Set(selection.getState().ids);
  if (!ids.delete(row.node.id)) ids.add(row.node.id);
  selection.setState({ ids, anchor: row.key });
}

/** Галочка: объект вместе с прочитанным внутри. Отмечено всё — снимает. */
export function check(rows: readonly Row[], row: NodeRow) {
  const inside = [row, ...rowsInside(rows, row)].filter(canPick).map((r) => r.node.id);
  const ids = new Set(selection.getState().ids);
  const full = inside.every((id) => ids.has(id));
  for (const id of inside)
    if (full) ids.delete(id);
    else ids.add(id);
  selection.setState({ ids, anchor: row.key });
}

/** Отметить или снять объекты списком. */
export function mark(uids: readonly string[], on: boolean) {
  selection.setState((s) => {
    const ids = new Set(s.ids);
    for (const uid of uids)
      if (on) ids.add(uid);
      else ids.delete(uid);
    return { ids };
  });
}

/** Shift+щелчок: всё от опорной строки до этой. */
export function selectRange(rows: readonly Row[], row: NodeRow, current: string | null) {
  const anchor = selection.getState().anchor ?? current ?? row.key;
  const from = rows.findIndex((r) => r.key === anchor);
  const to = rows.indexOf(row);
  const start = from < 0 ? to : from;
  const picked = rows.slice(Math.min(start, to), Math.max(start, to) + 1).filter(canPick);
  selection.setState({ ids: new Set(picked.map((r) => r.node.id)), anchor });
}

/** Строки внутри строки: идут за ней, пока уровень больше. */
export function rowsInside(rows: readonly Row[], row: Row): Row[] {
  const at = rows.indexOf(row) + 1;
  const end = rows.findIndex((r, i) => i >= at && r.level <= row.level);
  return rows.slice(at, end < 0 ? undefined : end);
}
