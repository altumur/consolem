import { useState, type CSSProperties } from "react";

const KEY = "cfg.dcCols";
/** Ширина списка камер (l) и кадра (v). */
export interface Columns {
  l?: number | undefined;
  v?: number | undefined;
}
function saved(): Columns {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "null") ?? {}) as Columns;
  } catch {
    return {};
  }
}
/** Ширины столбцов шага «Настройка»: их помнит браузер. */
export function useColumns() {
  const [columns, setColumns] = useState(saved);
  const put = (id: keyof Columns, px: number | null) => {
    const next: Columns = { ...columns, [id]: px ?? undefined };
    setColumns(next);
    if (next.l ?? next.v) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  };
  const style = {
    ...(columns.l !== undefined && { "--dc-l": `${columns.l}px` }),
    ...(columns.v !== undefined && { "--dc-v": `${columns.v}px` }),
  } as CSSProperties;
  return { columns, put, style };
}
