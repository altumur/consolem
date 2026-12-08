import type { Point } from "../frame/geometry";
import type { Values } from "./family";

type Points = readonly Point[];
/** Зона или исключение детектора на кадре. */
export interface Area {
  type: "in" | "ex";
  points: Points;
  /** Как область записана на сервере: имя и другие её поля */
  raw: Readonly<Record<string, unknown>>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isPoint = (v: unknown): v is Point => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number");
export const pointsOf = (v: unknown): Point[] => (Array.isArray(v) ? v.filter(isPoint) : []);

export const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
/** Прямоугольник и многоугольник — точками; линия — не область. */
export function polygonOf(zone: unknown): Point[] | null {
  if (!isRecord(zone) || zone["shape"] === "line" || zone["shape"] === "polyline") return null;
  const points = pointsOf(zone["points"]);
  const [a, b] = points;
  if (zone["shape"] === "rect" && a && b && points.length === 2)
    return box(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
  return points.length > 2 ? points : null;
}
export function lineOf(zone: unknown): Point[] | null {
  if (!isRecord(zone) || zone["shape"] !== "line") return null;
  const points = pointsOf(zone["points"]);
  return points.length === 2 ? points : null;
}

/** Области детектора: первая зона хранится в zone, остальные и исключения — в extraZones. */
export function areasOf({ zone, extraZones }: Values): Area[] {
  const main = polygonOf(zone);
  const extra = (Array.isArray(extraZones) ? extraZones : [])
    .filter(isRecord)
    .map((raw): Area => ({ type: raw["type"] === "ex" ? "ex" : "in", points: pointsOf(raw["points"]), raw }));
  const all = [...(main ? [{ type: "in" as const, points: main, raw: zone as Area["raw"] }] : []), ...extra];
  // Порядок — как после записи: первая зона впереди
  const first = all.find((a) => a.type === "in");
  return first ? [first, ...all.filter((a) => a !== first)] : all;
}

/** Области → поля детектора. Линия в zone (у детектора линии) остаётся. */
export function zonesOf(areas: readonly Area[], { zone }: Values): { zone: unknown; extraZones: unknown } {
  const keeps = isRecord(zone) && !polygonOf(zone);
  const first = keeps ? undefined : areas.find((a) => a.type === "in");
  const rest = areas.filter((a) => a !== first);
  return {
    zone: first ? mainZone(first) : keeps ? zone : undefined,
    extraZones: rest.length ? rest.map(({ type, points, raw }) => ({ ...named(raw), type, points })) : undefined,
  };
}
function mainZone({ points, raw }: Area) {
  // Прямоугольник, который не трогали, остаётся прямоугольником
  if (raw["shape"] !== undefined && JSON.stringify(polygonOf(raw)) === JSON.stringify(points)) return raw;
  return { ...named(raw), shape: "polygon", points };
}
const named = (raw: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(raw).filter(([name]) => name !== "shape" && name !== "type"));

/** Область 2 счётчика посетителей и перехода из области в область. */
export const zoneToOf = ({ zoneTo }: Values): Point[] | null =>
  isRecord(zoneTo) && pointsOf(zoneTo["points"]).length > 2 ? pointsOf(zoneTo["points"]) : null;

/** Новый поддетектор: где он стоит на кадре и с чего начинает. */
export function newSubdetector(kind: string): Record<string, unknown> {
  const area = {
    mask: box(0.02, 0.3, 0.18, 0.62),
    stop: box(0.72, 0.66, 0.97, 0.88),
    abandoned: box(0.72, 0.66, 0.97, 0.88),
    multi: box(0.05, 0.6, 0.95, 0.98),
  }[kind];
  const line: Point[] = [
    [0.6, 0.6],
    [0.6, 0.95],
  ];
  const timeSec = { dwell: 30, stop: 10, abandoned: 10, a2a: 0 }[kind];
  return {
    subdetectorKind: kind,
    enabled: true,
    zone: isLine(kind)
      ? { shape: "line", points: line }
      : { shape: "polygon", points: area ?? box(0.55, 0.6, 0.75, 0.8) },
    ...(kind === "line" && { direction: "both" }),
    ...(kind === "a2a" && { zoneTo: { points: box(0.78, 0.6, 0.96, 0.8) } }),
    ...((kind === "dwell" || kind === "a2a") && { timeMode: "gt" }),
    ...(timeSec !== undefined && { timeSec }),
    ...(kind === "multi" && { minObjects: 3 }),
    ...(kind === "abandoned" && { lostObjectType: "any" }),
    ...(kind !== "mask" && { classes: ["person", "car", "bike"] }),
  };
}
export const isLine = (kind: unknown) => kind === "line" || kind === "stripe";
