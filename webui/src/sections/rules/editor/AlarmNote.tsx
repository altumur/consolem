import type { RuleContent } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { systemKey } from "../catalog";
import { useReference } from "../queries";
import type { RuleWords } from "../words";

const NOTIFY = ["ntf.email", "ntf.push", "ntf.tg"] as const;
/** Тревога в правиле с событием сервера: их будет по одной на камеру. */
export function AlarmNote({ content, words }: { content: RuleContent; words: RuleWords }) {
  const t = useT();
  const declared = useReference()?.ruleActions.map(systemKey) ?? [];
  if (!content.triggers.some((x) => words.noun(words.eventKinds(x)) === "server")) return null;
  const list = NOTIFY.filter((key) => declared.includes(key)).map((key) => `«${t(`rules.step.${key}`)}»`);
  return (
    <div className="sub rl-cond-sub">
      {[t("rules.alarmEach"), list.length > 0 && t("rules.alarmOne", { list: list.join(", ") })]
        .filter(Boolean)
        .join(" ")}
    </div>
  );
}
