import type { MessageKey } from "../../core/i18n/languages";
import { askNewRule } from "../../core/nav/newRule";
import type { Place } from "../../core/nav/link";
import { pagePlace } from "../../core/nav/rulesPage";

/** Страница правила в «Автоматизации». */
export const rulePlace = (id: string) => pagePlace({ type: "rule", id });

/** Шаблоны «Автоматизации», которые забирают записи, и что запускает их. */
const TEMPLATES = { rgap: "event", revt: "event", rsch: "schedule", rheld: "schedule", rarch: "schedule" } as const;
type PullTemplate = keyof typeof TEMPLATES;
/** Окно «Новое правило» с шаблоном; units — камеры или хранилище-источник, которые сразу встают в правило. */
export const pullRule = (template: PullTemplate, units: readonly string[] = [], note?: MessageKey, back?: Place) =>
  askNewRule({
    start: TEMPLATES[template],
    from: template,
    ...(back && { back }),
    ...(units.length > 0 && { unit: units.join(","), ...(note && { note }) }),
  });
