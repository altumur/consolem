import { useEffect, useState } from "react";
import { useIntl } from "react-intl";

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

/** Текущее время, раз в секунду. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

/** Значение поля datetime-local. */
export function localInput(ms: number): string {
  const d = new Date(ms);
  return new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function dayStart(ms: number, shift = 0): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + shift).getTime();
}
