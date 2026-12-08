import { createStore } from "zustand/vanilla";
import type { MessageKey } from "../i18n/languages";
import type { Place } from "./link";
import { nav } from "./nav";

/** С чего начать новое правило: запуск, шаблон или событие объекта (motion, io.input, output, record). */
export interface RuleSeed {
  start: "event" | "schedule";
  from: string;
  /** Объекты, которые встанут в правило, через запятую */
  unit?: string;
  /** Что консоль подставила */
  note?: MessageKey;
  /** Отменили — вернуться сюда */
  back?: Place | undefined;
}
const NOTES: Record<string, MessageKey> = {
  motion: "rules.seed.trigger",
  "io.input": "rules.seed.trigger",
  output: "rules.seed.action",
};
export const newRule = createStore<{ seed: RuleSeed | null }>(() => ({ seed: null }));
/** Шаблон правила; событие или действие самого объекта — не шаблон. */
export const seedTemplate = ({ from }: RuleSeed) =>
  ["motion", "io.input", "output", "record"].includes(from) ? "" : from;
/** Открыть «Автоматизацию» с окном «Новое правило». */
export function askNewRule(seed: RuleSeed) {
  const note = seed.note ?? NOTES[seed.from];
  newRule.setState({ seed: { ...seed, ...(note && { note }) } });
  nav.getState().go({ app: "rules" }, { link: true });
}
