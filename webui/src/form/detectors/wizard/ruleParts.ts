import { createContext, use, type ComponentType } from "react";
import type { RuleCreate } from "../../../core/api/gen/contract.schemas";
import type { OwnRule, WizardDraft } from "./draft";
import { ruleOf } from "./rules";
import type { WizardPlan } from "./usePlan";

type Rules = ComponentType<{ rules: readonly RuleCreate[] }>;
type OnBroken = (broken: boolean) => void;
/** Что мастер берёт у «Автоматизации»: правило словами и его редактор. */
export interface RuleParts {
  /** События правил */
  Events: Rules;
  /** События и действия правил */
  Plan: Rules;
  /** Действия одной строкой */
  Actions: Rules;
  Editor: ComponentType<{ rule: RuleCreate; onChange: (own: OwnRule) => void; onBroken: OnBroken }>;
  /** Что не так с правилом */
  Issues: ComponentType<{ rule: RuleCreate; onBroken: OnBroken }>;
}
export const RulePartsContext = createContext<RuleParts | null>(null);
export function useRuleParts(): RuleParts {
  const parts = use(RulePartsContext);
  if (!parts) throw new Error("мастеру детекторов не дали редактор правил");
  return parts;
}
/** Правила, которые создаст мастер: по одному на событие. */
export const plannedRules = ({ rule }: WizardDraft, { events, fit }: WizardPlan) =>
  events.map(({ event, match }) => {
    const common = { name: "", owner: "", kind: fit[0]?.kind ?? "", cameras: fit.map((c) => c.uid) };
    return ruleOf({ ...common, event: { event, match } }, rule);
  });
