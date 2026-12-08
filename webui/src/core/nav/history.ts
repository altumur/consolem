import type { Place } from "./link";

export interface Step {
  place: Place;
  /** Прокрутка карточки, к которой вернёт «Назад» */
  scroll?: number;
}
export interface Trail {
  steps: Step[];
  pos: number;
}
const MAX = 100;

// Вкладка шагом не считается, но запоминается: «Назад» вернёт на неё
function sameStep(a: Place, b: Place): boolean {
  const key = ({ app, node, slice, option, event, job, topic }: Place) =>
    JSON.stringify([app, node, slice, option, event, job, topic]);
  return key(a) === key(b);
}

/** Переход. force — переход по ссылке: шаг всегда, даже если сменилась только вкладка. */
export function visit(trail: Trail, place: Place, force = false): Trail {
  const current = trail.steps[trail.pos];
  if (current && !force && sameStep(current.place, place)) {
    const steps = trail.steps.with(trail.pos, { ...current, place });
    return { steps, pos: trail.pos };
  }
  const steps = [...trail.steps.slice(0, trail.pos + 1), { place }].slice(-MAX);
  return { steps, pos: steps.length - 1 };
}

export function jump(trail: Trail, pos: number): Trail {
  return trail.steps[pos] ? { ...trail, pos } : trail;
}
