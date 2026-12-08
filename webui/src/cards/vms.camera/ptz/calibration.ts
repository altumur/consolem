/** Точка калибровки: место на обзорном кадре (доли) и положение PTZ (pan и tilt от −1 до 1). */
export interface Point {
  x: number;
  y: number;
  pan: number;
  tilt: number;
}
export type Trouble = "few" | "lineFrame" | "linePtz" | "many" | "onePart" | "far";
export interface Check {
  /** Что мешает привязке */
  block: Trouble[];
  /** Что стоит поправить */
  warn: Trouble[];
  /** Номера точек далеко от остальных, с нуля */
  bad: number[];
  /** Средняя погрешность, градусы */
  error: number | null;
}

const TILT_DEG = 80;
/** Угол от −180 до 180. */
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
interface Degrees {
  x: number;
  y: number;
  p: number;
  t: number;
}
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/** Точки почти на одной линии или почти в одном месте (разброс меньше eps). */
function onLine(xs: readonly number[], ys: readonly number[], eps: number): boolean {
  const [mx, my] = [mean(xs), mean(ys)];
  const xx = mean(xs.map((x) => (x - mx) ** 2));
  const yy = mean(ys.map((y) => (y - my) ** 2));
  const xy = mean(xs.map((x, i) => (x - mx) * ((ys[i] ?? 0) - my)));
  const d = Math.sqrt(Math.max(0, (xx + yy) ** 2 / 4 - (xx * yy - xy * xy)));
  const [large, small] = [(xx + yy) / 2 + d, (xx + yy) / 2 - d];
  return large < eps || small / large < 0.03;
}

type Vector = readonly [number, number, number];
const det = (a: Vector, b: Vector, c: Vector) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);

/** Место кадра → угол, методом наименьших квадратов: угол = a·x + b·y + c. */
function fit(points: readonly Degrees[], of: (q: Degrees) => number): ((q: Degrees) => number) | null {
  const sum = (f: (q: Degrees) => number) => points.reduce((all, q) => all + f(q), 0);
  const column = (f: (q: Degrees) => number): Vector => [sum((q) => f(q) * q.x), sum((q) => f(q) * q.y), sum(f)];
  const [X, Y, ONE, B] = [column((q) => q.x), column((q) => q.y), column(() => 1), column(of)];
  const d = det(X, Y, ONE);
  if (Math.abs(d) < 1e-12) return null;
  const [a, b, c] = [det(B, Y, ONE) / d, det(X, B, ONE) / d, det(X, Y, B) / d];
  return (q) => a * q.x + b * q.y + c;
}
/** На сколько градусов точка расходится с оценкой по точкам. */
function misses(points: readonly Degrees[]): ((q: Degrees) => number) | null {
  const [p, t] = [fit(points, (q) => q.p), fit(points, (q) => q.t)];
  return p && t && ((q) => Math.hypot(wrap(p(q) - q.p), t(q) - q.t));
}

/** Проверка точек. Настоящий расчёт делает сервер, здесь — чтобы назвать плохую точку. */
export function checkPoints(points: readonly Point[], { min, max }: { min: number; max: number }): Check {
  const start = (points[0]?.pan ?? 0) * 180;
  const all = points.map(({ x, y, pan, tilt }) => ({ x, y, p: start + wrap(pan * 180 - start), t: tilt * TILT_DEG }));
  const block: Trouble[] = [];
  const warn: Trouble[] = [];
  const bad: number[] = [];
  if (all.length < min) block.push("few");
  if (all.length >= 3) {
    const [xs, ys] = [all.map((q) => q.x), all.map((q) => q.y)];
    const spread = (list: number[]) => Math.max(...list) - Math.min(...list);
    if (onLine(xs, ys, 4e-4)) block.push("lineFrame");
    else if (
      onLine(
        all.map((q) => q.p),
        all.map((q) => q.t),
        1,
      )
    )
      block.push("linePtz");
    if (!block.length && (spread(xs) < 0.3 || spread(ys) < 0.08)) warn.push("onePart");
  }
  if (all.length > max) block.push("many");
  const miss = all.length >= 4 ? misses(all) : null;
  if (miss && all.length >= min) {
    // Без плохой точки остальные ложатся на оценку ровно, а сама она от этой оценки далеко
    const tries = all.flatMap((q, i) => {
      const rest = all.filter((x) => x !== q);
      const f = misses(rest);
      return f ? [{ i, own: f(q), worst: Math.max(...rest.map(f)) }] : [];
    });
    const best = tries.sort((a, b) => a.worst - b.worst)[0];
    if (best && best.own > 3 && best.own > 4 * Math.max(best.worst, 0.5)) bad.push(best.i);
  }
  if (bad.length) warn.push("far");
  return { block, warn, bad, error: miss ? mean(all.map(miss)) : null };
}
