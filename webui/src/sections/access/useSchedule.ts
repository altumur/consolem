import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import type { Catalog } from "./model";

/** Название дня недели: 1 — понедельник. */
export function useWeekday() {
  const { formatDate } = useIntl();
  // 1 января 2024 — понедельник
  return (day: number) => formatDate(Date.UTC(2024, 0, day), { weekday: "short", timeZone: "UTC" });
}
export function useScheduleText() {
  const t = useT();
  const weekday = useWeekday();
  return ({ every, at, days, tz }: Catalog["schedule"]) =>
    t("access.scheduleText", {
      days: every === "day" ? t("access.everyDay") : days.map(weekday).join(", "),
      at,
      tz,
    });
}
