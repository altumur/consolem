import { useIntl } from "react-intl";
import { useWord } from "../../../core/i18n/useWord";
import type { ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useLists } from "../queries";

import { DAY_MIN, dateOf, hm, type Interval, type Span } from "./math";

/** Расписание словами. */
export function useScheduleText() {
  const t = useT();
  const word = useWord();
  const intl = useIntl();
  const { groups } = useLists();

  const dow = (n: number) => word(`rules.dow.${n}`, "");
  const shortDate = (d: Date) => intl.formatDate(d, { day: "numeric", month: "short" });
  const longDate = (text: string) => (text ? intl.formatDate(dateOf(text), { dateStyle: "long" }) : "—");
  const group = (id: string) => groups.find((g) => g.id === id)?.name ?? t("rules.days.gone");
  const interval = ([from = "", to = ""]: Interval) => {
    if (from !== to) return `${from}–${to}`;
    return from === "00:00" ? t("rules.sch.allDay") : t("rules.sch.dayFrom", { from });
  };
  const list = (l: readonly Interval[]) => l.map(interval).join(", ") || t("rules.sch.no");
  const spans = (l: readonly Span[]) =>
    l
      .map(([a, b]) => (b - a >= DAY_MIN ? t("rules.sch.allDay") : `${hm(a)}–${b >= DAY_MIN ? "24:00" : hm(b)}`))
      .join(", ") || t("rules.sch.idle");
  const duration = (min: number) => t("rules.sch.duration", { h: Math.floor(min / 60), m: Math.round(min % 60) });
  const special = (o: ScheduleWrite["overrides"][number]) => {
    if (o.mode === "none") return t("rules.sch.idle");
    if (o.mode === "full") return t("rules.sch.allDay");
    return o.mode === "same" ? t("rules.sch.likeDay", { day: dow(o.dow ?? 1) }) : list(o.intervals ?? []);
  };
  const weekText = (week: ScheduleWrite["week"]) => {
    const days = new Map<string, number[]>();
    week.forEach((l, i) => {
      if (l.length) days.set(list(l), [...(days.get(list(l)) ?? []), i + 1]);
    });
    return [...days].map(([time, n]) => `${daysText(n)} ${time}`).join("; ") || t("rules.sch.noDay");
  };
  const daysText = (n: number[]) => {
    const [first, last] = [n[0] ?? 1, n.at(-1) ?? 1];
    if (n.length === 7) return t("rules.everyDay");
    const row = last - first === n.length - 1 && n.length > 2;
    return row ? `${dow(first)}–${dow(last)}` : n.map(dow).join(", ");
  };
  const base = (s: ScheduleWrite): string => {
    switch (s.kind) {
      case "week":
        return weekText(s.week);
      case "cycle":
        return t("rules.sch.cycleText", {
          n: s.cycle.length,
          start: longDate(s.cycle.start),
          on: s.cycle.days.filter((l) => l.length).length,
        });
      case "dates":
        return t("rules.sch.datesText", {
          n: s.dates.length,
          list: s.dates
            .slice(0, 3)
            .map((x) => (x.date ? shortDate(dateOf(x.date)) : "—"))
            .join(", "),
        });
      case "astro":
        return t(`rules.sch.astroText.${s.astro.window}`, { from: s.astro.offsetStartMin, to: s.astro.offsetEndMin });
      case "always":
        return t("rules.sch.allDay");
      default:
        return t("rules.sch.never");
    }
  };
  const full = (s: ScheduleWrite) =>
    s.overrides.length
      ? t("rules.sch.withDays", {
          base: base(s),
          days: s.overrides.map((o) => `«${group(o.dayGroupId)}» — ${special(o)}`).join(", "),
        })
      : base(s);
  return { base, full, list, spans, special, group, duration, shortDate, longDate, dow };
}
