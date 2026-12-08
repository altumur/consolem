export interface Preset {
  n: number;
  name: string;
  /** false — у пресета есть только имя */
  savedOnDevice?: boolean;
  /** Записанное положение, если камера его сообщила */
  pan?: number;
  tilt?: number;
  zoom?: number;
}
export interface Step {
  preset: number;
  dwellSec: number;
  speed?: number;
}
export interface Tour {
  id: string;
  name: string;
  steps: Step[];
  order?: "seq" | "random";
  pauseSec?: number;
  onManual?: "pause" | "stop";
  resumeSec?: number;
  resumeFrom?: "same" | "first";
  /** Тур запускается сам, когда камерой не управляют. Так — только один тур камеры */
  idleStartSec?: number;
}

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
export const readTours = (value: unknown) => list<Tour>(value);
export const readPresets = (value: unknown) => list<Preset>(value).toSorted((a, b) => a.n - b.n);

/** Первый свободный номер пресета; null — все заняты. */
export function freePreset(presets: readonly Preset[], max: number): number | null {
  for (let n = 1; n <= max; n += 1) if (!presets.some((p) => p.n === n)) return n;
  return null;
}

/** Круг тура без учёта переездов, секунд. */
export const circleSec = (t: Tour) => t.steps.reduce((sum, s) => sum + s.dwellSec, 0) + (t.pauseSec ?? 0);

export type TourProblem = { key: "fewSteps" | "noName" } | { key: "noPreset"; step: number; preset: number };
export function tourProblems(t: Tour, presets: readonly Preset[]): TourProblem[] {
  const out: TourProblem[] = [];
  if (t.steps.length < 2) out.push({ key: "fewSteps" });
  t.steps.forEach((s, i) => {
    if (!presets.some((p) => p.n === s.preset)) out.push({ key: "noPreset", step: i + 1, preset: s.preset });
  });
  if (!t.name.trim()) out.push({ key: "noName" });
  return out;
}

const startStep = (p: Preset): Step => ({ preset: p.n, dwellSec: 10, speed: 50 });
/** Новый тур. Номер удалённого тура не берём: правило запустило бы не тот тур. */
export function newTour(name: string, presets: readonly Preset[], now: number): Tour {
  return { id: `t${now.toString(36)}`, name, steps: presets.slice(0, 2).map(startStep) };
}

export function addStep(t: Tour, presets: readonly Preset[]): Tour {
  const last = t.steps.at(-1);
  const next = presets.find((p) => p.n > (last?.preset ?? 0)) ?? presets.find((p) => p.n !== last?.preset);
  return next ? { ...t, steps: [...t.steps, { ...startStep(next), ...last, preset: next.n }] } : t;
}
export function moveStep(t: Tour, from: number, by: -1 | 1): Tour {
  const step = t.steps[from];
  return step ? { ...t, steps: t.steps.toSpliced(from, 1).toSpliced(from + by, 0, step) } : t;
}

/** Тур в список: новый — в конец. Сам запускается только один. */
export function putTour(tours: readonly Tour[], tour: Tour): Tour[] {
  const saved = { ...tour, name: tour.name.trim() };
  const rest = tours.map((t) => {
    if (t.id === tour.id) return saved;
    if (tour.idleStartSec === undefined) return t;
    const other = { ...t };
    delete other.idleStartSec;
    return other;
  });
  return tours.some((t) => t.id === tour.id) ? rest : [...rest, saved];
}
