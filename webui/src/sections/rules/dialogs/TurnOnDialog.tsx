import { useEffect, useEffectEvent, useState } from "react";
import type { Rule } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { useLists } from "../queries";
import { useRuleActions } from "../useRuleActions";
import { isWideKnown, wideSteps } from "../wide";
import { useRuleWords } from "../words";
import { WideNote } from "./WideNote";

/** «Включить» одного правила: сразу, а с широким действием — с вопросом. */
export function TurnOnDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const rule = useLists().rules.find((r) => r.id === id);
  return rule ? <Ask rule={rule} onClose={onClose} /> : null;
}

function Ask({ rule, onClose }: { rule: Rule; onClose: () => void }) {
  const t = useT();
  const words = useRuleWords([rule]);
  const { setMode } = useRuleActions();
  const [sure, setSure] = useState(false);
  const known = isWideKnown(rule, words);
  const wide = known && wideSteps(rule, words).length > 0;
  const run = () => {
    onClose();
    void setMode([rule.id], "work");
  };
  const runNow = useEffectEvent(run);
  useEffect(() => {
    if (known && !wide) runNow();
  }, [known, wide]);
  if (!wide) return null;
  return (
    <Dialog
      wide
      title={t("rules.stateTitle", { mode: t("rules.stateVerb.work"), n: 1 })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.back")}</Button>
          <Button primary disabled={!sure} onClick={run}>
            {t("rules.stateVerb.work")}
          </Button>
        </>
      }
    >
      <WideNote rules={[rule]} words={words} sure={sure} onSure={setSure} />
    </Dialog>
  );
}
