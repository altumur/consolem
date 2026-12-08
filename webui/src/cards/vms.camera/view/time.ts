import { useIntl } from "react-intl";
import { wallDate, wallMs } from "../../../core/zone";

/** Время словами: везде 24 часа. */
export function useTime() {
  const intl = useIntl();
  const format = (options: Intl.DateTimeFormatOptions) => (ms: number) =>
    intl.formatDate(ms, { hourCycle: "h23", ...options });
  const two = "2-digit" as const;
  return {
    time: format({ hour: two, minute: two }),
    clock: format({ hour: two, minute: two, second: two }),
    day: format({ day: two, month: two }),
    short: format({ day: two, month: two, hour: two, minute: two }),
    full: format({ day: two, month: two, hour: two, minute: two, second: two }),
    date: format({ weekday: "short", day: two, month: two, year: "numeric" }),
    month: format({ month: "long", year: "numeric" }),
    weekday: format({ weekday: "short" }),
  };
}

export function dayStart(ms: number, shift = 0): number {
  const d = wallDate(ms);
  return wallMs(new Date(d.getFullYear(), d.getMonth(), d.getDate() + shift));
}
