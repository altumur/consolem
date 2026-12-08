import type { RuleContent } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { toast } from "../../../ui/toasts";
import type { Change } from "../changes";
import { LeaveGuard } from "../parts";
import { ChangeItem } from "../ChangeTable";
import { useChanges } from "../useChanges";
import type { RuleWords } from "../words";
import { PlanDialog } from "./PlanDialog";

interface Props {
  was: RuleContent;
  content: RuleContent;
  words: RuleWords;
  /** Что не так с правилом */
  problems: readonly string[];
  /** Окно плана открыто */
  open: boolean;
  onOpen: (open: boolean) => void;
  onReset: () => void;
  onApply: () => Promise<void>;
  creating?: boolean;
}
const SHOWN = 2;
const LISTED = 5;
/** Подвал правки: сколько изменено, сброс, план и вопрос при уходе. */
export function RuleFoot({ was, content, words, problems, open, onOpen, onReset, onApply, creating = false }: Props) {
  const t = useT();
  const diff = useChanges(words)(was, content);
  const created: Change = {
    label: t("rules.c.created"),
    before: "—",
    after: t("rules.c.willCreate", { name: content.name }),
  };
  const name = t("rules.f.name");
  const changes = creating ? [created, ...diff.filter((c) => c.label !== name)] : diff;
  const n = changes.length;
  return (
    <div className="main-actions bk-foot card-foot">
      <span className="sub bk-foot-text">
        {t("rules.unapplied")}: <b>{n}</b>{" "}
        {`${t("rules.changesN", { n })} — ${changes
          .slice(0, SHOWN)
          .map((c) => c.label)
          .join(", ")}${n > SHOWN ? "…" : ""}`}
      </span>
      <span className="tfoot-gap" />
      <Button
        small
        onClick={() => {
          onReset();
          toast(t("rules.draftReset"));
        }}
      >
        {t("common.reset")}
      </Button>
      <Button small primary onClick={() => onOpen(true)}>
        {t("card.showPlan", { n })}
      </Button>
      {open && (
        <PlanDialog
          was={creating ? null : was}
          content={content}
          changes={changes}
          words={words}
          problems={problems}
          onClose={() => onOpen(false)}
          onApply={onApply}
        />
      )}
      <LeaveGuard dirty title={t("rules.leave.ruleTitle")}>
        <p>{t("rules.leave.rule", { name: content.name, n })}</p>
        <ul className="bk-del">
          {changes.slice(0, LISTED).map((c, i) => (
            <ChangeItem key={i} change={c} />
          ))}
        </ul>
      </LeaveGuard>
    </div>
  );
}
