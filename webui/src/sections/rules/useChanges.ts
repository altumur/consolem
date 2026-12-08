import { useWord } from "../../core/i18n/useWord";
import type { RuleContent } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { changesOf, type Show } from "./changes";
import { hasBranches, modeOf, nestedCount } from "./model";
import { type RuleWords } from "./words";

/** Разница двух содержимых правила словами. */
export function useChanges(words: RuleWords) {
  const t = useT();
  const word = useWord();
  const yesNo = (v: boolean) => t(v ? "common.yes" : "common.no");
  const show: Show = {
    trigger: words.trigger,
    condition: words.condition,
    step: (s) => (hasBranches(s) ? t("rules.sum.nested", { step: words.step(s), n: nestedCount(s) }) : words.step(s)),
    content(field, c) {
      switch (field) {
        case "enabled":
          return t(`rules.mode.${modeOf(c)}`);
        case "repeat":
          return t(`rules.repeat.${c.repeat}`);
        case "runMode":
          return yesNo(c.runMode === "manual");
        case "runAt":
          return words.runAt(c);
        case "runAsRoleId":
          return c.runAsRoleId ? words.role(c.runAsRoleId) : t("rules.roleSystem");
        case "serverId":
          return c.serverId ? words.unit(c.serverId) : "—";
        case "labels":
          return c.labels?.join(", ") || "—";
        case "validForSec":
          return String(c.validForSec ?? 30);
        case "whenLogic":
        case "condLogic":
          return word(`rules.logic.${c[field] ?? "all"}`, "");
        default: {
          const v = c[field];
          if (typeof v === "boolean") return yesNo(v);
          return typeof v === "string" || typeof v === "number" ? String(v) || "—" : "—";
        }
      }
    },
  };
  return (was: RuleContent, now: RuleContent) => changesOf(was, now, show);
}
