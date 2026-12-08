import type { Rule, RuleContent } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { goneNames } from "./model";
import { useRuleProblem } from "./problem";
import { useIssueText, type RuleWords } from "./words";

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
/** Всё, что не так с правилом, как оно сейчас на экране. */
export function useProblems(words: RuleWords) {
  const problemOf = useRuleProblem(words);
  const goneText = useGoneText();
  return (c: RuleContent, self: string | null): string[] =>
    [...new Set([problemOf(c, self), goneText(c)])].filter((x) => x !== "");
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
