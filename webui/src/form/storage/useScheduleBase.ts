import { useIntl } from "react-intl";
import type { ScheduleWrite } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useWord } from "../../core/i18n/useWord";

type Interval = ScheduleWrite["week"][number][number];

/** Основа расписания одной строкой, без особых дней. */
export function useScheduleBase() {
  const t = useT();
  const word = useWord();
  const intl = useIntl();
  const dow = (n: number) => word(`rules.dow.${n}`, "");
  const interval = ([from = "", to = ""]: Interval) => {
    if (from !== to) return `${from}–${to}`;
    return from === "00:00" ? t("rules.sch.allDay") : t("rules.sch.dayFrom", { from });
  };
  const daysText = (n: number[]) => {
    const [first, last] = [n[0] ?? 1, n.at(-1) ?? 1];
    if (n.length === 7) return t("rules.everyDay");
    return last - first === n.length - 1 && n.length > 2 ? `${dow(first)}–${dow(last)}` : n.map(dow).join(", ");
  };
  return (s: ScheduleWrite): string => {
    switch (s.kind) {
      case "week": {
        const days = new Map<string, number[]>();
        s.week.forEach((list, i) => {
          const text = list.map(interval).join(", ");
          if (list.length) days.set(text, [...(days.get(text) ?? []), i + 1]);
        });
        return [...days].map(([time, n]) => `${daysText(n)} ${time}`).join("; ") || t("rules.sch.noDay");
      }
      case "cycle":
        return t("rules.sch.cycleText", {
          n: s.cycle.length,
          start: s.cycle.start ? intl.formatDate(`${s.cycle.start}T00:00`, { dateStyle: "long" }) : "—",
          on: s.cycle.days.filter((l) => l.length).length,
        });
      case "dates":
        return t("rules.sch.datesText", {
          n: s.dates.length,
          list: s.dates
            .slice(0, 3)
            .map((x) => (x.date ? intl.formatDate(`${x.date}T00:00`, { day: "numeric", month: "short" }) : "—"))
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
}
