import { useRef } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

const CHECK = 30;
const EXTRA = 36;
const MAX = 640;
const MIN = 40;
/** Ниже этого столбец не сжать */
const LEAST: Record<string, number> = {
  short: 44,
  name: 80,
  kindName: 60,
  ip: 90,
  vendor: 60,
  model: 60,
  geo: 90,
  azimuth: 44,
  codec: 70,
  res: 70,
  server: 70,
  state: 70,
};

/** Столбец, которого на узкой карточке не видно: своей ширины у него ещё нет */
const USUAL: Record<string, number> = {
  short: 52,
  name: 160,
  kindName: 84,
  ip: 104,
  vendor: 92,
  model: 104,
  geo: 140,
  azimuth: 64,
  codec: 104,
  fps: 60,
  res: 120,
  server: 120,
};

// Ширина живёт, пока открыта страница: одна на все таблицы того же вида
const store = createStore<Record<string, Record<string, number> | undefined>>(() => ({}));

/** Своя ширина столбцов. extra — справа есть ещё столбец без заголовка. */
export function useWidths(table: string, columns: readonly string[], extra = false) {
  const ref = useRef<HTMLTableElement>(null);
  const widths = useStore(store, (s) => s[table]);
  const cells = () => [...(ref.current?.tHead?.rows[0]?.cells ?? [])].slice(1);
  const put = (column: string, width: number) => {
    // Первая правка снимает ширину со всех столбцов: иначе соседи прыгнут
    const was = widths ?? Object.fromEntries(columns.map((c, i) => [c, cells()[i]?.offsetWidth || (USUAL[c] ?? 100)]));
    const next = Math.round(Math.min(MAX, Math.max(LEAST[column] ?? MIN, width)));
    store.setState({ [table]: { ...was, [column]: next } });
  };
  const total = Object.values(widths ?? {}).reduce((sum, w) => sum + w, CHECK + (extra ? EXTRA : 0));
  const api = {
    own: widths !== undefined,
    of: (column: string) => widths?.[column],
    put,
    /** По самой широкой ячейке */
    fit: (column: string) => {
      const at = columns.indexOf(column) + 1;
      const rows = [...(ref.current?.rows ?? [])].filter((r) => r.cells.length > at);
      put(column, Math.max(...rows.map((r) => r.cells[at]?.scrollWidth ?? 0)) + 10);
    },
    reset: () => store.setState({ [table]: undefined }),
    style: widths && { width: total, minWidth: "100%" },
  };
  return [ref, api] as const;
}
export type Widths = ReturnType<typeof useWidths>[1];
