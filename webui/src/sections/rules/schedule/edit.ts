import type { ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { cut, DAY_MIN, hm, minutes, span, toIntervals, union, type Interval, type Span } from "./math";

/** Список интервалов расписания: день недели, день цикла, дата, особый день. */
export interface ListKey {
  list: "week" | "cycle" | "dates" | "overrides";
  n: number;
}

export function listAt(s: ScheduleWrite, { list, n }: ListKey): Interval[] {
  if (list === "week") return s.week[n] ?? [];
  if (list === "cycle") return s.cycle.days[n] ?? [];
  return (list === "dates" ? s.dates[n]?.intervals : s.overrides[n]?.intervals) ?? [];
}
export function withList(s: ScheduleWrite, { list, n }: ListKey, next: Interval[]): ScheduleWrite {
  switch (list) {
    case "week":
      return { ...s, week: s.week.with(n, next) };
    case "cycle":
      return { ...s, cycle: { ...s.cycle, days: s.cycle.days.with(n, next) } };
    case "dates":
      return { ...s, dates: s.dates.map((x, i) => (i === n ? { ...x, intervals: next } : x)) };
    case "overrides":
      return { ...s, overrides: s.overrides.map((x, i) => (i === n ? { ...x, intervals: next } : x)) };
  }
}

/** Пересекающиеся интервалы — в один. Интервал не длиннее суток: слитый длиннее — два по 24 часа. */
export function normal(list: readonly Interval[]): Interval[] {
  const spans = union(list.map(span)).flatMap(([a, b]): Span[] =>
    b - a <= DAY_MIN
      ? [[a, b]]
      : [
          [a, a + DAY_MIN],
          [b - DAY_MIN, b],
        ],
  );
  return toIntervals(spans);
}
export const added = (list: readonly Interval[], [from, to]: Span): Interval[] => normal([...list, [hm(from), hm(to)]]);

/** Новый интервал: через час после последнего. */
export function nextInterval(list: readonly Interval[]): Interval {
  const last = list.at(-1);
  if (!last) return ["09:00", "18:00"];
  const end = span(last)[1];
  return [hm(end + 60), hm(end + 120)];
}

/** Выделить мышью время в нескольких днях: добавить или стереть. */
export function painted(s: ScheduleWrite, keys: readonly ListKey[], at: Span, erase: boolean): ScheduleWrite {
  return keys.reduce((now, key) => (erase ? erased(now, key, at) : withList(now, key, added(listAt(now, key), at))), s);
}
/**
 * Стереть время дня. Утро интервала через полночь — в следующих сутках: стирание правит и вчерашний день,
 * а кусок после полуночи уходит в следующий. Стирают только в неделе и цикле: у них есть соседний день.
 */
function erased(s: ScheduleWrite, key: ListKey, [from, to]: Span): ScheduleWrite {
  const total = key.list === "week" ? s.week.length : s.cycle.days.length;
  const day = (by: number): ListKey => ({ ...key, n: (key.n + by + total) % total });
  const drop = (now: ScheduleWrite, at: ListKey, part: Span): ScheduleWrite => {
    const left = cut(listAt(now, at).map(span), part);
    const own = withList(now, at, normal(toIntervals(left.filter(([a]) => a < DAY_MIN))));
    const late = left.filter(([a]) => a >= DAY_MIN);
    const next = { ...at, n: (at.n + 1) % total };
    return late.length ? withList(own, next, normal([...listAt(own, next), ...toIntervals(late)])) : own;
  };
  return drop(drop(s, day(-1), [from + DAY_MIN, to + DAY_MIN]), key, [from, to]);
}

const ALL_DAY: Interval = ["00:00", "00:00"];
const week = (workdays: Interval | null, weekend: Interval | null): Interval[][] =>
  Array.from({ length: 7 }, (_, i) => {
    const x = i < 5 ? workdays : weekend;
    return x ? [x] : [];
  });
export const WEEK_TEMPLATES = {
  wd8: week(["08:00", "20:00"], null),
  wd9: week(["09:00", "18:00"], null),
  night: week(["20:00", "08:00"], ["20:00", "08:00"]),
  we: week(null, ALL_DAY),
  all: week(ALL_DAY, ALL_DAY),
  clear: week(null, null),
} as const;
export type WeekTemplate = keyof typeof WEEK_TEMPLATES;

// ── Список интервалов: одинаковые интервалы разных дней — одной строкой ──
const same = (a: Interval, b: Interval) => a[0] === b[0] && a[1] === b[1];
export interface IntervalGroup {
  interval: Interval;
  days: number[];
}
export function groups(weekList: readonly Interval[][]): IntervalGroup[] {
  const found: IntervalGroup[] = [];
  weekList.forEach((list, day) => {
    for (const interval of list) {
      const was = found.find((g) => same(g.interval, interval));
      if (was) was.days.push(day);
      else found.push({ interval, days: [day] });
    }
  });
  return found.toSorted((a, b) => minutes(a.interval[0]) - minutes(b.interval[0]));
}
/** Интервал из дней недели — в другие дни и с другим временем. Нет дней — интервал убран. */
export function regroup(s: ScheduleWrite, was: Interval, days: readonly number[], next: Interval = was): ScheduleWrite {
  return {
    ...s,
    week: s.week.map((list, day) => {
      const rest = list.filter((x) => !same(x, was));
      return days.includes(day) ? normal([...rest, next]) : rest;
    }),
  };
}

export interface EditorProps {
  schedule: ScheduleWrite;
  now: Date;
  /** null — менять нельзя */
  onChange: ((s: ScheduleWrite) => void) | null;
}
