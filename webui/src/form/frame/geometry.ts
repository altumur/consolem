/** Точка кадра в долях: 0…1 по ширине и по высоте. */
export type Point = readonly [x: number, y: number];
/** Кадр рисуем в таких единицах: 16 × 9. */
export const WIDTH = 160;
export const HEIGHT = 90;

export const isPoint = (v: unknown): v is Point =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number");

const round = (v: number) => Number(v.toFixed(4));
export const clamp = (v: number, min = 0, max = 1) => round(Math.min(max, Math.max(min, v)));

/** Расстояние в единицах рисунка: по осям доли кадра разной длины. */
export const distance = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * WIDTH, (a[1] - b[1]) * HEIGHT);

/** Сдвиг фигуры целиком: край кадра её останавливает. */
export function shift(points: readonly Point[], dx: number, dy: number): Point[] {
  const stop = (by: number, of: number[]) => Math.min(Math.max(by, -Math.min(...of)), 1 - Math.max(...of));
  const x = stop(
    dx,
    points.map((p) => p[0]),
  );
  const y = stop(
    dy,
    points.map((p) => p[1]),
  );
  return points.map((p) => [clamp(p[0] + x), clamp(p[1] + y)]);
}

/** Сторона у точки; null — рядом стороны нет. У ломаной (open) последняя точка с первой не соединена. */
export function nearSide(points: readonly Point[], at: Point, open = false): number | null {
  const far = points.slice(0, open ? -1 : undefined).map((a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    const [dx, dy] = [(b[0] - a[0]) * WIDTH, (b[1] - a[1]) * HEIGHT];
    const along = ((at[0] - a[0]) * WIDTH * dx + (at[1] - a[1]) * HEIGHT * dy) / (dx * dx + dy * dy || 1);
    const k = Math.min(1, Math.max(0, along));
    return distance([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], at);
  });
  const least = Math.min(...far);
  return least < 2.5 ? far.indexOf(least) : null;
}

/** Шаг стрелки; null — не стрелка. */
export function arrowStep(key: string, shiftKey: boolean): Point | null {
  const d = shiftKey ? 0.05 : 0.01;
  switch (key) {
    case "ArrowLeft":
      return [-d, 0];
    case "ArrowRight":
      return [d, 0];
    case "ArrowUp":
      return [0, -d];
    case "ArrowDown":
      return [0, d];
    default:
      return null;
  }
}
