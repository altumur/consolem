import type { Place } from "../../core/nav/link";

/** Страница правила в «Автоматизации». */
export const rulePlace = (id: string): Place => ({ app: "rules", option: `rule|${id}` });

/** Шаблоны «Автоматизации», которые забирают записи, и что запускает их. */
const TEMPLATES = { rgap: "event", revt: "event", rsch: "schedule", rheld: "schedule", rarch: "schedule" } as const;
export type PullTemplate = keyof typeof TEMPLATES;
/** Новое правило по шаблону. */
export const newRulePlace = (template: PullTemplate): Place => ({
  app: "rules",
  option: `new|${TEMPLATES[template]}|${template}`,
});
