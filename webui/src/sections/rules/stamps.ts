import { useQuery } from "@tanstack/react-query";
import { meQuery } from "../../core/kinds/queries";

/** Время запусков и версий — в часовом поясе системы. */
export function useStamps() {
  const timeZone = useQuery(meQuery).data?.timezone;
  const zone = timeZone ? { timeZone } : {};
  return {
    /** «2026-11-11 07:58» */
    stamp: (at: string) =>
      new Intl.DateTimeFormat("sv-SE", { ...zone, dateStyle: "short", timeStyle: "short" }).format(Date.parse(at)),
    /** «07:58:12» */
    clock: (at: string) => new Intl.DateTimeFormat("sv-SE", { ...zone, timeStyle: "medium" }).format(Date.parse(at)),
  };
}
