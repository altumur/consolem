import type { Rule, RuleContent } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { goneNames } from "./model";
import { useIssueText } from "./words";

/** Правило ссылается на то, чего больше нет; иначе — пусто. */
export function useGoneText() {
  const t = useT();
  return (c: RuleContent): string => {
    const gone = goneNames(c);
    const [name] = gone;
    if (name === undefined) return "";
    return gone.length === 1
      ? t("rules.goneOne", { name })
      : t("rules.goneMany", { names: gone.map((x) => `«${x}»`).join(", ") });
  };
}
/** Что не так с правилом. */
export function useRuleIssue() {
  const issueText = useIssueText();
  const goneText = useGoneText();
  return (rule: Rule): string => {
    const reason = rule.status?.reason ?? "";
    return (reason === "rule.targetGone" && goneText(rule)) || issueText(reason);
  };
}
