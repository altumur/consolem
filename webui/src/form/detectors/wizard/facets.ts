import { compareText } from "../../../core/i18n/compare";
/** Измерение отбора: модели, серверы… */
export interface Dimension<T> {
  id: string;
  label: string;
  of: (item: T) => readonly string[];
  /** Подпись значения, если значение — код или uid */
  name?: (value: string) => string;
}
/** Что выбрано: измерение → значение. */
export type Picked = Readonly<Record<string, string>>;

export const matches = <T>(dims: readonly Dimension<T>[], item: T, picked: Picked, except?: Dimension<T>) =>
  dims.every((d) => {
    const value = picked[d.id];
    return d === except || value === undefined || d.of(item).includes(value);
  });

/** Значения измерения и сколько их при выборе в остальных; частые — первыми. */
export function count<T>(dims: readonly Dimension<T>[], items: readonly T[], picked: Picked, dim: Dimension<T>) {
  const n = new Map<string, number>();
  for (const item of items)
    if (matches(dims, item, picked, dim))
      for (const value of dim.of(item)) if (value) n.set(value, (n.get(value) ?? 0) + 1);
  return [...n].sort(([a, x], [b, y]) => y - x || compareText(a, b, true));
}
