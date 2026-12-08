const isPair = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number");
export interface Size {
  min: readonly [number, number];
  max: readonly [number, number];
}
/** Размер объекта; части нет — без ограничения. */
export function sizeOf(value: unknown): Size {
  const { min, max } = (value ?? {}) as { min?: unknown; max?: unknown };
  return { min: isPair(min) ? min : [0, 0], max: isPair(max) ? max : [1, 1] };
}
/** Меньшее не выше большего: вторая граница идёт за первой. */
export function withSize(size: Size, part: "min" | "max", next: readonly [number, number]): Size {
  return part === "min"
    ? { min: next, max: [Math.max(size.max[0], next[0]), Math.max(size.max[1], next[1])] }
    : { max: next, min: [Math.min(size.min[0], next[0]), Math.min(size.min[1], next[1])] };
}
export const isWhole = ({ min, max }: Size) => min.every((v) => v === 0) && max.every((v) => v === 1);
export const percent = (share: number) => Math.round(share * 1000) / 10;
