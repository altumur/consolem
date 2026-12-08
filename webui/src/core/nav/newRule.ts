import { createStore } from "zustand/vanilla";
import type { MessageKey } from "../i18n/languages";
import { nav } from "./nav";

/** С чего начать новое правило: запуск, шаблон или событие объекта (motion, io.input, output, record). */
export interface RuleSeed {
  start: "event" | "schedule";
  from: string;
  /** Объекты, которые встанут в правило, через запятую */
  unit?: string;
  /** Что консоль подставила */
  note?: MessageKey;
}
export const newRule = createStore<{ seed: RuleSeed | null }>(() => ({ seed: null }));
/** Открыть «Автоматизацию» с окном «Новое правило». */
export function askNewRule(seed: RuleSeed) {
  newRule.setState({ seed });
  nav.getState().go({ app: "rules" }, { link: true });
}
