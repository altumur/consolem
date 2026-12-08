import type { Unit } from "../../core/api/gen/contract.schemas";
import { rowsOf, type Props, type Row } from "./recording";

export type Binding = "here" | "free" | "other";

/** Пишет ли камера сюда, в другое хранилище или никуда. */
export function bindingOf(rows: readonly Row[], archiveId: string): Binding {
  const on = rows.filter((r) => r.recordMode !== "none");
  if (on.some((r) => r.archiveId === archiveId)) return "here";
  return on.length ? "other" : "free";
}

export const SORTS = ["name", "bind", "stream", "pre", "ret", "dec", "days"] as const;
export type Sort = (typeof SORTS)[number];
/** Камера в таблице хранилища. */
export interface CameraLine {
  unit: Unit;
  /** Свойства с черновиком */
  props: Props;
  rows: Row[];
  /** Настройка записи сюда; нет — не пишет */
  row: Row | null;
  /** Отбор — по применённому: правка не уводит строку с экрана */
  binding: Binding;
}
export function lineOf(unit: Unit, props: Props, archiveId: string): CameraLine {
  const rows = rowsOf(props, unit);
  return {
    unit,
    props,
    rows,
    row: rows.find((r) => r.archiveId === archiveId && r.recordMode !== "none") ?? null,
    binding: bindingOf(rowsOf(unit.properties, unit), archiveId),
  };
}

export const DEFAULT_PRE = 5;
/** Предзапись строки; у репликации её нет. */
export function preOf({ rows, row }: CameraLine): number | null {
  if (!row || row.recordMode === "replica") return null;
  return row.preRecordSec ?? (row.main ? undefined : rows.find((r) => r.main)?.preRecordSec) ?? DEFAULT_PRE;
}

const DECIMATIONS = ["", "keyframes", "20s", "30s", "60s", "120s", "240s"];
function sortValue(line: CameraLine, by: Sort, days: number): string | number | null {
  const { unit, row, binding } = line;
  if (by === "name") return unit.name;
  if (by === "bind") return ["here", "other", "free"].indexOf(binding);
  if (!row) return null;
  // Срок 0 — без ограничения: больше любого
  if (by === "ret") return (row.retentionDays ?? days) || Infinity;
  if (by === "dec") return DECIMATIONS.indexOf(typeof row.decimation === "string" ? row.decimation : "");
  if (by === "days") return row.now.depthDays ?? null;
  return by === "pre" ? preOf(line) : (row.stream ?? "");
}

/** По столбцу; пустое — всегда в конце. */
export function sortLines(lines: readonly CameraLine[], by: Sort, desc: boolean, days: number): CameraLine[] {
  const sign = desc ? -1 : 1;
  return lines
    .map((line) => ({ line, v: sortValue(line, by, days) }))
    .toSorted(({ v: a }, { v: b }) => {
      if (a === null || b === null) return Number(a === null) - Number(b === null);
      if (typeof a === "number" && typeof b === "number") return a === b ? 0 : sign * (a < b ? -1 : 1);
      return sign * String(a).localeCompare(String(b), undefined, { numeric: true });
    })
    .map(({ line }) => line);
}
