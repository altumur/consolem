import { zoneOffset } from "../../../core/zone";

const SEC = 1000;
const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

// Шаг подписей и сколько мелких делений внутри него
const STEPS: [step: number, minor: number][] = [
  [10 * SEC, 5],
  [30 * SEC, 3],
  [MIN, 4],
  [5 * MIN, 5],
  [10 * MIN, 5],
  [15 * MIN, 3],
  [30 * MIN, 6],
  [HOUR, 4],
  [2 * HOUR, 4],
  [3 * HOUR, 3],
  [6 * HOUR, 6],
  [12 * HOUR, 4],
  [DAY, 4],
  [2 * DAY, 2],
  [7 * DAY, 7],
];
const LAST = STEPS[STEPS.length - 1] ?? [DAY, 4];
const MAX_LABELS = 8;

interface Tick {
  at: number;
  /** Подпись: время, время с секундами, дата; null — мелкое деление */
  label: "time" | "seconds" | "day" | null;
}

/** Деления шкалы по местному времени. */
export function ticksOf(from: number, to: number, offset = zoneOffset(from)): Tick[] {
  const [step, parts] = STEPS.find(([s]) => (to - from) / s <= MAX_LABELS) ?? LAST;
  const minor = step / parts;
  const out: Tick[] = [];
  for (let at = Math.ceil((from - offset) / minor) * minor + offset; at <= to; at += minor) {
    const local = at - offset;
    const label = local % step ? null : local % DAY === 0 ? "day" : step < MIN ? "seconds" : "time";
    out.push({ at, label });
  }
  return out;
}

const MIN_ZOOM = MIN;
const MAX_ZOOM = 31 * DAY;
/** Масштаб шкалы: мельче или крупнее на шаг. */
export const scaled = (zoom: number, larger: boolean) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * (larger ? 0.8 : 1.25)));

export interface Range {
  from: number;
  to: number;
}
// Шкала читается дорого: самый свежий край не дочитываем, пока он не отстал заметно
const STALE = 2 * MIN;
export function covers(range: Range, center: number, zoom: number, now: number): boolean {
  return range.from <= center - zoom / 2 && range.to >= Math.min(center + zoom / 2, now - STALE);
}
/** Что прочитать, чтобы шкалу можно было ещё и потянуть. */
export const around = (center: number, zoom: number, now: number): Range => ({
  from: center - zoom,
  to: Math.min(now, center + zoom),
});
