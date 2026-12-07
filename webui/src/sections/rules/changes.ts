import type { RuleContent } from "../../core/api/gen/contract.schemas";
import type { MessageKey } from "../../core/i18n/languages";

export interface Change {
  /** Подпись строки плана; n — номер события, условия или шага */
  label: MessageKey;
  n?: number;
  before: string;
  after: string;
}
/** Чем показать значения правила: слова даёт интерфейс. */
export interface Show {
  content: (field: keyof RuleContent, c: RuleContent) => string;
  trigger: (x: RuleContent["triggers"][number]) => string;
  condition: (x: RuleContent["conditions"][number]) => string;
  step: (x: RuleContent["steps"][number]) => string;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const FIELDS: readonly [field: keyof RuleContent, label: MessageKey][] = [
  ["name", "rules.f.name"],
  ["enabled", "rules.f.state"],
  ["ratePerMinute", "rules.f.rate"],
  ["repeat", "rules.f.repeat"],
  ["validForSec", "rules.f.valid"],
  ["operatorMenu", "rules.f.menu"],
  ["allowChain", "rules.f.chain"],
  ["runMode", "rules.f.manualOnly"],
  ["whenLogic", "rules.f.whenLogic"],
  ["windowSec", "rules.f.window"],
  ["runAt", "rules.f.runAt"],
  ["condLogic", "rules.f.condLogic"],
  ["owner", "rules.f.owner"],
  ["purpose", "rules.f.purpose"],
  ["serverId", "rules.f.server"],
  ["runAsRoleId", "rules.f.role"],
  ["labels", "rules.f.labels"],
];
// Умолчания полей, которых может не быть
const DEFAULTS: Partial<Record<keyof RuleContent, unknown>> = {
  whenLogic: "all",
  condLogic: "all",
  validForSec: 30,
  labels: [],
};

/** Чем одно содержимое правила отличается от другого: строки плана и истории. */
export function changesOf(was: RuleContent, now: RuleContent, show: Show): Change[] {
  const value = (c: RuleContent, field: keyof RuleContent) =>
    field === "enabled" ? [c.enabled, c.logOnly] : (c[field] ?? DEFAULTS[field] ?? null);
  const fields = FIELDS.filter(([field]) => !same(value(was, field), value(now, field))).map(
    ([field, label]): Change => ({ label, before: show.content(field, was), after: show.content(field, now) }),
  );
  return [
    ...fields,
    ...listChanges("rules.f.triggerN", was.triggers, now.triggers, show.trigger),
    ...listChanges("rules.f.conditionN", was.conditions, now.conditions, show.condition),
    ...listChanges("rules.f.stepN", was.steps, now.steps, show.step),
  ];
}

function listChanges<T>(label: MessageKey, was: readonly T[], now: readonly T[], show: (x: T) => string): Change[] {
  const text = (x: T | undefined) => (x === undefined ? "—" : show(x));
  return Array.from({ length: Math.max(was.length, now.length) }, (_, i) => i)
    .filter((i) => !same(was[i], now[i]))
    .map((i) => ({ label, n: i + 1, before: text(was[i]), after: text(now[i]) }));
}
