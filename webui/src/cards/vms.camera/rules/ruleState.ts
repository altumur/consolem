import type { Rule } from "../../../core/api/gen/contract.schemas";

const BROKEN = ["refused", "unfit"];
/** Что выбрал администратор или ошибка; слово — rec.rules.<состояние>. Режим объекта на это не влияет. */
export function ruleState({ enabled, logOnly, status }: Rule) {
  if (BROKEN.includes(status?.state ?? "")) return "error";
  if (!enabled) return "off";
  return logOnly ? "logOnly" : "on";
}
