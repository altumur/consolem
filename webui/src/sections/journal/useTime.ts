import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { meQuery } from "../../core/kinds/queries";
import { useJournal } from "./state";

const DAY = 86_400_000;
const time = { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" } as const;

/** Время событий — в часовом поясе системы. */
export function useTime() {
  const t = useT();
  const intl = useIntl();
  const timeZone = useQuery(meQuery).data?.timezone ?? "UTC";
  const dayOf = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(at);
  const day = (at: number) => {
    const ago = Math.round((Date.parse(dayOf(Date.now())) - Date.parse(dayOf(at))) / DAY);
    if (ago === 0) return t("log.today");
    if (ago === 1) return t("log.yesterday");
    return intl.formatDate(at, { timeZone, day: "numeric", month: "short" });
  };
  const clock = (at: number) => intl.formatTime(at, { ...time, timeZone });
  const minutes = (at: number) => clock(at).slice(0, 5);
  const offset = (at: number) => utcOffset(at, timeZone);
  const now = useJournal((s) => s.now);
  const year = new Date(now).getUTCFullYear();
  return {
    /** «вчера 22:49:36» */
    short: (at: number) => `${day(at)} ${clock(at)}`,
    minutes: (at: number) => `${day(at)} ${minutes(at)}`,
    full: (at: number) => `${intl.formatDate(at, { timeZone, dateStyle: "full" })}, ${clock(at)} (${offset(at)})`,
    span: (from: number, to: number) =>
      dayOf(from) === dayOf(to - 1)
        ? `${day(from)} ${minutes(from)}–${minutes(to)}`
        : `${day(from)} ${minutes(from)} – ${day(to)} ${minutes(to)}`,
    /** Со смещением пояса системы */
    iso: (at: number) =>
      new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "medium" })
        .format(at)
        .replace(" ", "T") + offset(at).slice(3),
    timeZone,
    offset: offset(now),
    // С переходом на летнее время смещение у записей разное: вместо него имя пояса
    zone: offset(Date.UTC(year, 0, 15)) === offset(Date.UTC(year, 6, 15)) ? offset(now) : timeZone,
  };
}

function utcOffset(at: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(at);
  const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
  return `UTC${name.replace("GMT", "") || "+00:00"}`;
}

export const eventTime = (e: { at: string; occurredAt?: string }) => Date.parse(e.occurredAt ?? e.at);
