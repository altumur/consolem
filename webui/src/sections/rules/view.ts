import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { RuleContent, ScheduleWrite } from "../../core/api/gen/contract.schemas";
import { useNav } from "../../core/nav/nav";
import type { RuleFilter } from "./model";
import { pagePlace, parsePage, type Page } from "../../core/nav/rulesPage";

export function usePage() {
  const option = useNav((s) => (s.place.app === "rules" ? s.place.option : undefined));
  const tab = useNav((s) => s.place.tab) ?? "cfg";
  const go = useNav((s) => s.go);
  return {
    page: parsePage(option),
    tab,
    open: (p: Page, to?: string) => go(pagePlace(p, to), { link: true }),
    openTab: (p: Page, to: string) => go(pagePlace(p, to)),
  };
}

// ── Список слева ──
type RuleDialog =
  | { type: "new" | "check" }
  | { type: "mute" | "delete"; ids: readonly string[] }
  | { type: "turnOn"; id: string }
  | { type: "state"; ids: readonly string[]; mode: "off" | "watch" | "work" };
interface View {
  filter: RuleFilter;
  marked: ReadonlySet<string>;
  dialog: RuleDialog | null;
  /** Отбор запусков правила */
  trace: TraceFilter;
  /** Раскрытые запуски */
  openFires: ReadonlySet<string>;
  /** Правило с неприменённой правкой; у нового есть имя и вид запуска */
  draft: { id: string | null; name?: string; start?: string } | null;
  /** Выбранное в окне «Новое правило» */
  newRule: Partial<NewRule>;
  /** Группа особых дней, к которой привела ссылка */
  dayGroup: string | null;
  /** Последнее открытое расписание */
  schedule: string | null;
  /** Несохранённое новое расписание */
  newSchedule: ScheduleWrite | null;
  /** Расписания «только здесь» нового правила: владельца получат, когда правило создадут */
  ownSchedules: readonly string[];
}
export interface NewRule {
  step: "start" | "template";
  start: RuleContent["start"];
  template: string;
  q: string;
}
export type TraceFilter = "all" | "fail" | "skip" | "watch";
export const view = createStore<View>(() => ({
  filter: "all",
  marked: new Set(),
  dialog: null,
  trace: "all",
  openFires: new Set(),
  draft: null,
  newRule: {},
  dayGroup: null,
  schedule: null,
  newSchedule: null,
  ownSchedules: [],
}));
const FLASH_MS = 2600;
/** Показать карточку группы особых дней. */
export function showGroup(dayGroup: string) {
  view.setState({ dayGroup });
  setTimeout(() => view.setState({ dayGroup: null }), FLASH_MS);
}
export const editNewRule = (set: Partial<NewRule>) => view.setState((s) => ({ newRule: { ...s.newRule, ...set } }));
export const useView = <T>(pick: (s: View) => T) => useStore(view, pick);
export const openDialog = (dialog: RuleDialog | null) => view.setState({ dialog });
export function toggleMark(id: string) {
  view.setState((s) => {
    const marked = new Set(s.marked);
    if (!marked.delete(id)) marked.add(id);
    return { marked };
  });
}
export function toggleFire(id: string) {
  view.setState((s) => {
    const openFires = new Set(s.openFires);
    if (!openFires.delete(id)) openFires.add(id);
    return { openFires };
  });
}
/** Новый запуск — сразу раскрытым. */
export const showFire = (id: string) =>
  view.setState((s) => ({ trace: "all", openFires: new Set(s.openFires).add(id) }));
export const clearMarks = () => view.setState({ marked: new Set() });
