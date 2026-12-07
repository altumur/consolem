import type { Place } from "../../core/nav/link";

/** Страница раздела: правило, новое правило, обзор, режимы, расписание… */
export type Page =
  | { type: "overview" | "modes" | "days" | "between" }
  | { type: "rule" | "schedule"; id: string }
  /** from — шаблон или копируемое правило */
  | { type: "new"; start: "event" | "schedule" | "manual"; from: string }
  | { type: "newSchedule"; from: string };

const SIMPLE = ["overview", "modes", "days", "between"] as const;

/** Страница — в поле option места: история «Назад» и «Вперёд» ходит по страницам раздела. */
export function parsePage(option: string | undefined): Page {
  const [type = "", a = "", b = ""] = (option ?? "").split("|");
  const simple = SIMPLE.find((s) => s === type);
  if (simple) return { type: simple };
  if ((type === "rule" || type === "schedule") && a) return { type, id: a };
  if (type === "new" && (a === "event" || a === "schedule" || a === "manual")) return { type, start: a, from: b };
  if (type === "newSchedule") return { type, from: a };
  return { type: "overview" };
}
export function pageOption(p: Page): string {
  switch (p.type) {
    case "rule":
    case "schedule":
      return `${p.type}|${p.id}`;
    case "new":
      return `new|${p.start}|${p.from}`;
    case "newSchedule":
      return `newSchedule|${p.from}`;
    default:
      return p.type;
  }
}
export const pagePlace = (p: Page, tab?: string): Place => ({
  app: "rules",
  option: pageOption(p),
  ...(tab !== undefined && { tab }),
});
