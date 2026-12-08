import type { Place } from "./link";

/** Страница раздела «Автоматизация»: правило, новое правило, обзор, режимы, расписание… */
export type Page =
  | { type: "overview" | "modes" | "days" | "between" | "newSchedule" }
  | { type: "rule" | "schedule"; id: string }
  /** from — шаблон или копируемое правило, unit — объект, который сразу встаёт в правило */
  | { type: "new"; start: "event" | "schedule" | "manual"; from: string; unit?: string };

const SIMPLE = ["overview", "modes", "days", "between", "newSchedule"] as const;

/** Страница — в поле option места: история «Назад» и «Вперёд» ходит по страницам раздела. */
export function parsePage(option: string | undefined): Page {
  const [type = "", a = "", b = "", unit] = (option ?? "").split("|");
  const simple = SIMPLE.find((s) => s === type);
  if (simple) return { type: simple };
  if ((type === "rule" || type === "schedule") && a) return { type, id: a };
  if (type === "new" && (a === "event" || a === "schedule" || a === "manual"))
    return { type, start: a, from: b, ...(unit && { unit }) };
  return { type: "overview" };
}
export function pageOption(p: Page): string {
  switch (p.type) {
    case "rule":
    case "schedule":
      return `${p.type}|${p.id}`;
    case "new":
      return `new|${p.start}|${p.from}${p.unit ? `|${p.unit}` : ""}`;
    default:
      return p.type;
  }
}
export const pagePlace = (p: Page, tab?: string): Place => ({
  app: "rules",
  option: pageOption(p),
  ...(tab !== undefined && { tab }),
});
