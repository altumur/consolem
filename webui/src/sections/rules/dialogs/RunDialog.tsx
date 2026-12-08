import { useState } from "react";
import { createAction } from "../../../core/api/action";
import { runRule } from "../../../core/api/gen/contract";
import type { Rule, RuleFire, RuleRunRequest, RuleStep } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Confirm } from "../../../ui/Confirm";
import { toast } from "../../../ui/toasts";
import { hasBranches, isMuted } from "../model";
import { useAct } from "../queries";
import { doneOf } from "../useFires";
import { useNow } from "../../../core/now";
import { usePage } from "../view";
import type { RuleWords } from "../words";

function Steps({ steps, words }: { steps: readonly RuleStep[]; words: RuleWords }) {
  return (
    <ul className="bk-del">
      {steps.map((s, i) => (
        <li key={i}>
          {words.step(s)}
          {hasBranches(s) && <Steps steps={[...s.yes, ...s.no]} words={words} />}
        </li>
      ))}
    </ul>
  );
}

/** «Запустить сейчас»: действия — на живых устройствах, поэтому сначала видно, какие. */
export function RunDialog({ rule, words, onClose }: { rule: Rule; words: RuleWords; onClose: () => void }) {
  const t = useT();
  const act = useAct();
  const { openTab } = usePage();
  const now = useNow(30_000);
  const [run] = useState(() => createAction<RuleRunRequest, RuleFire>((body) => runRule(rule.id, body)));
  const start = async () => {
    const res = await act(["ruleFires", "rulePrompts"], () => run({}));
    if (!res) return;
    openTab({ type: "rule", id: rule.id }, "runs");
    toast(t("rules.ran", { result: res.value.result, ...doneOf(res.value) }));
  };
  return (
    <Confirm
      title={t("rules.runTitle", { name: rule.name })}
      action={t("rules.runDo")}
      onConfirm={() => void start()}
      onClose={onClose}
    >
      {isMuted(rule, now) && <p className="sub">{t("rules.runMuted")}</p>}
      {rule.conditions.length > 0 && <p className="sub">{t("rules.runCond")}</p>}
      <p>{t(rule.logOnly ? "rules.runWatch" : "rules.runActs")}</p>
      <Steps steps={rule.steps} words={words} />
    </Confirm>
  );
}
