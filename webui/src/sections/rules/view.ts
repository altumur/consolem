import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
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
  | { type: "state"; ids: readonly string[]; mode: "off" | "watch" | "work" };
interface View {
  filter: RuleFilter;
  marked: ReadonlySet<string>;
  dialog: RuleDialog | null;
  /** Отбор запусков правила */
  trace: TraceFilter;
}
export type TraceFilter = "all" | "fail" | "skip" | "watch";
export const view = createStore<View>(() => ({ filter: "all", marked: new Set(), dialog: null, trace: "all" }));
export const useView = <T>(pick: (s: View) => T) => useStore(view, pick);
export const openDialog = (dialog: RuleDialog | null) => view.setState({ dialog });
export function toggleMark(id: string) {
  view.setState((s) => {
    const marked = new Set(s.marked);
    if (!marked.delete(id)) marked.add(id);
    return { marked };
  });
}
export const clearMarks = () => view.setState({ marked: new Set() });
