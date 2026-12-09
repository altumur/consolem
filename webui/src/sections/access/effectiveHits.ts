import { compareText } from "../../core/i18n/compare";
import type { EffRow } from "./effRows";

/** Признак объекта, по которому сужают итог. */
export interface Dim {
  id: string;
  label: string;
  of: (row: EffRow) => readonly string[];
  text: (value: string) => string;
}
/** Выбранные значения: признак → значение. */
export type EffFilter = Readonly<Record<string, string>>;

/** Объект подходит под отбор; skip — признак, который не считать. */
export const hits = (dims: readonly Dim[], row: EffRow, filter: EffFilter, skip = "") =>
  dims.every(({ id, of }) => id === skip || !filter[id] || of(row).includes(filter[id]));

/** Значения признака со счётом: сколько объектов оно даст вместе с остальным отбором. */
export function valuesOf(dims: readonly Dim[], dim: Dim, rows: readonly EffRow[], filter: EffFilter) {
  const found = new Map<string, number>();
  for (const row of rows)
    if (hits(dims, row, filter, dim.id)) for (const v of dim.of(row)) if (v) found.set(v, (found.get(v) ?? 0) + 1);
  return [...found]
    .map(([value, n]) => ({ value, n, text: dim.text(value) }))
    .sort((a, b) => b.n - a.n || compareText(a.text, b.text, true));
}
