import { pagePlace } from "../../core/nav/rulesPage";

/** Страница правила в «Автоматизации». */
export const rulePlace = (id: string) => pagePlace({ type: "rule", id });

/** Шаблоны «Автоматизации», которые забирают записи, и что запускает их. */
const TEMPLATES = { rgap: "event", revt: "event", rsch: "schedule", rheld: "schedule", rarch: "schedule" } as const;
type PullTemplate = keyof typeof TEMPLATES;
/** Новое правило по шаблону; units — камеры или хранилище-источник, которые сразу встают в правило. */
export const newRulePlace = (template: PullTemplate, units: readonly string[] = []) =>
  pagePlace({
    type: "new",
    start: TEMPLATES[template],
    from: template,
    ...(units.length > 0 && { unit: units.join(",") }),
  });
