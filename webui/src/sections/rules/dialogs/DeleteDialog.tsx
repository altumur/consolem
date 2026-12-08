import { useT } from "../../../core/i18n/I18n";
import { Confirm } from "../../../ui/Confirm";
import { allSteps, isSystemStep } from "../model";
import { useLists } from "../queries";
import { useRuleActions } from "../useRuleActions";
import { useView } from "../view";
import { nameItems } from "./NameList";

const CALLERS = 5;
/** Удалить правила: что пропадёт, потом отсчёт. */
export function DeleteDialog({ ids, onClose }: { ids: readonly string[]; onClose: () => void }) {
  const t = useT();
  const { rules } = useLists();
  const { deleteLater } = useRuleActions();
  const draft = useView((s) => s.draft);
  const list = rules.filter((r) => ids.includes(r.id));
  const buttons = list.filter((r) => r.operatorMenu).length;
  const drafted = list.find((r) => r.id === draft?.id);
  const callers = rules.filter(
    (r) =>
      !ids.includes(r.id) &&
      allSteps(r.steps).some((s) => isSystemStep(s) && s.ruleId !== undefined && ids.includes(s.ruleId)),
  );
  const n = list.length;
  const label = n === 1 && list[0] ? `«${list[0].name}»` : t("rules.count", { n });
  if (!n) return null;
  return (
    <Confirm
      title={t("rules.deleteTitle", { n })}
      action={t("rules.deleteDo")}
      count={n}
      onConfirm={() =>
        deleteLater(
          list.map((r) => r.id),
          label,
        )
      }
      onClose={onClose}
    >
      <p>{t("rules.deleteLoss")}</p>
      <ul className="bk-del">
        {nameItems(list, t)}
        <li>{t("rules.deleteHistory", { n })}</li>
        {buttons > 0 && <li>{t("rules.deleteButtons", { n: buttons })}</li>}
        {drafted && <li>{t("rules.deleteDraft", { name: drafted.name })}</li>}
      </ul>
      {callers.length > 0 && (
        <>
          <p>{t("rules.deleteCallers")}</p>
          <ul className="bk-del">
            {callers.slice(0, CALLERS).map((r) => (
              <li key={r.id}>{t("rules.deleteCaller", { name: r.name, n })}</li>
            ))}
          </ul>
        </>
      )}
      <p>{t("rules.deleteStays")}</p>
    </Confirm>
  );
}
