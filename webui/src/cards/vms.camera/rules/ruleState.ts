import type { Rule } from "../../../core/api/gen/contract.schemas";

const BROKEN = ["refused", "unfit"];
/** Что с правилом: слово — rec.rules.<состояние>. */
export function ruleState({ enabled, logOnly, status }: Rule) {
  if (!enabled || status?.state === "off") return "off";
  if (BROKEN.includes(status?.state ?? "")) return "error";
  return logOnly ? "logOnly" : "on";
}
