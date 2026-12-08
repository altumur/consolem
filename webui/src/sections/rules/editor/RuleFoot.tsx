import { useState } from "react";
import type { RuleContent } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { useChanges } from "../useChanges";
import type { RuleWords } from "../words";

interface Props {
  was: RuleContent;
  content: RuleContent;
  words: RuleWords;
  /** Окно плана открыто */
  open: boolean;
  onOpen: (open: boolean) => void;
  onReset: () => void;
  onApply: () => Promise<void>;
  creating?: boolean;
}
/** Подвал правки: сколько изменено, сброс и план. */
export function RuleFoot({ was, content, words, open, onOpen, onReset, onApply, creating = false }: Props) {
  const t = useT();
  const changes = useChanges(words)(was, content);
  const [busy, setBusy] = useState(false);
  const labels = changes.map((c) => t(c.label, { n: c.n ?? 0 }));
  const n = Math.max(1, changes.length);
  const apply = async () => {
    setBusy(true);
    await onApply();
    setBusy(false);
  };
  return (
    <div className="main-actions bk-foot card-foot">
      <span className="sub bk-foot-text">
        {creating ? t("rules.newUnsaved") : t("rules.unapplied", { n, list: labels.join(", ") })}
      </span>
      <span className="tfoot-gap" />
      <Button small onClick={onReset}>
        {t("common.reset")}
      </Button>
      <Button small primary onClick={() => onOpen(true)}>
        {t("card.showPlan", { n })}
      </Button>
      {open && (
        <Dialog
          wide
          title={t("rules.plan")}
          onClose={() => onOpen(false)}
          foot={
            <>
              <Button onClick={() => onOpen(false)}>{t("common.cancel")}</Button>
              <Button primary busy={busy} onClick={() => void apply()}>
                {t("rules.apply", { n })}
              </Button>
            </>
          }
        >
          <table className="bk-table">
            <tbody>
              <tr>
                <th>{t("rules.plan.what")}</th>
                <th>{t("rules.plan.was")}</th>
                <th>{t("rules.plan.now")}</th>
              </tr>
              {changes.map((c, i) => (
                <tr key={labels[i]}>
                  <td>{labels[i]}</td>
                  <td>{c.before}</td>
                  <td>
                    <b>{c.after}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {creating && <p className="sub">{t("rules.plan.create")}</p>}
        </Dialog>
      )}
    </div>
  );
}
