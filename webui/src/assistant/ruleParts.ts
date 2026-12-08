import { createContext, useContext, type ComponentType } from "react";
import type { AssistLearnLink, RuleContent, Schedule, ScheduleWrite } from "../core/api/gen/contract.schemas";

// Правило словами умеет показать раздел «Автоматизация», учебную главу — «Обучение», а ассистент разделов не видит: части даёт оболочка
export interface RulePartsValue {
  /** was null — правило новое; schedules — расписания, которых на сервере ещё нет */
  Rule: ComponentType<{
    was: RuleContent | null;
    now: RuleContent;
    schedules: readonly Pick<Schedule, "id" | "name">[];
  }>;
  Schedule: ComponentType<{ schedule: ScheduleWrite }>;
  Learn: ComponentType<{ links: AssistLearnLink[] }>;
}
const Context = createContext<RulePartsValue | null>(null);
export const RuleParts = Context.Provider;
export function useRuleParts(): RulePartsValue {
  const parts = useContext(Context);
  if (!parts) throw new Error("Оболочка не дала частей правил");
  return parts;
}
