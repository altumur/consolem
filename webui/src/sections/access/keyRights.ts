import type { AccessKey } from "../../core/api/gen/contract.schemas";

const parts = (at: number, timeZone: string) => {
  const list = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  return (type: string) => Number(list.find((p) => p.type === type)?.value);
};
/** Конец дня «ГГГГ-ММ-ДД» в часовом поясе: момент. */
export function endOfDay(day: string, timeZone: string): string {
  const wanted = Date.parse(`${day}T23:59:59Z`);
  const shift = (at: number) => {
    const p = parts(at, timeZone);
    return Date.UTC(p("year"), p("month") - 1, p("day"), p("hour"), p("minute"), p("second")) - at;
  };
  // Второй раз — у самого перехода на летнее время, где сдвиг уже другой
  return new Date(wanted - shift(wanted - shift(wanted))).toISOString();
}
interface Who {
  myId: string;
  manager: boolean;
  admin: boolean;
}
/** Отозвать: свой — любой; чужой — кто управляет людьми; администратора — только администратор. */
export const canRevoke = (key: AccessKey, { myId, manager, admin }: Who, ownerIsAdmin: boolean) =>
  key.userId === myId || (manager && (admin || !ownerIsAdmin));
