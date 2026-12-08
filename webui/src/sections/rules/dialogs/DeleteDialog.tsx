import { useT } from "../../../core/i18n/I18n";
import { Confirm } from "../../../ui/Confirm";
import { allSteps, isSystemStep } from "../model";
import { useLists } from "../queries";
import { useRuleActions } from "../useRuleActions";
import { NameList } from "./NameList";

/** Удалить правила: что пропадёт, потом отсчёт. */
export function DeleteDialog({ ids, onClose }: { ids: readonly string[]; onClose: () => void }) {
  const t = useT();
  const { rules } = useLists();
  const { deleteLater } = useRuleActions();
  const list = rules.filter((r) => ids.includes(r.id));
  const buttons = list.filter((r) => r.operatorMenu).length;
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
      danger
      title={t("rules.deleteTitle", { n })}
      action={t("rules.deleteDo", { n })}
      {...(n > 1 && { count: n })}
      onConfirm={() =>
        deleteLater(
          list.map((r) => r.id),
          label,
        )
      }
      onClose={onClose}
    >
      <p>{t("rules.deleteLoss")}</p>
      <NameList rules={list} />
      <ul className="bk-del">
        <li>{t("rules.deleteHistory")}</li>
        {buttons > 0 && <li>{t("rules.deleteButtons", { n: buttons })}</li>}
      </ul>
      {callers.length > 0 && (
        <p>{t("rules.deleteCallers", { names: callers.map((r) => `«${r.name}»`).join(", "), n })}</p>
      )}
      <p className="sub">{t("rules.deleteStays")}</p>
    </Confirm>
  );
}
