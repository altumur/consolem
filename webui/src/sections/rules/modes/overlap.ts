import type { DayGroup, ObjectMode, Schedule } from "../../../core/api/gen/contract.schemas";
import { addDays, daySpans } from "../schedule/math";

const DAYS = 14;
interface Overlap {
  one: ObjectMode;
  two: ObjectMode;
  at: Date;
  to: Date;
}
/** Первое пересечение расписаний режимов за две недели: бывает после правки общего расписания. */
export function overlapOf(
  modes: readonly ObjectMode[],
  schedules: readonly Schedule[],
  groups: readonly DayGroup[],
  from: Date,
): Overlap | undefined {
  const list = modes.flatMap((mode) => {
    const plan = schedules.find((s) => s.id === mode.scheduleId);
    return plan ? [{ mode, plan }] : [];
  });
  for (let i = 0; i < DAYS; i++) {
    const day = addDays(from, i);
    const at = (min: number) => new Date(day.getTime() + min * 60_000);
    const spans = list
      .flatMap(({ mode, plan }) => daySpans(plan, groups, day).map(([a, b]) => ({ mode, a, b })))
      .toSorted((x, y) => x.a - y.a);
    for (const x of spans) {
      const y = spans.find((s) => s.mode !== x.mode && s.a >= x.a && s.a < x.b);
      if (y) return { one: x.mode, two: y.mode, at: at(y.a), to: at(Math.min(x.b, y.b)) };
    }
  }
  return undefined;
}
