import type { Rule } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Confirm } from "../../../ui/Confirm";
import { isBroken, modeOf, type RuleMode } from "../model";
import { useLists } from "../queries";
import { useRuleActions } from "../useRuleActions";
import { clearMarks } from "../view";
import { NameList } from "./NameList";

interface Props {
  ids: readonly string[];
  mode: RuleMode;
  onClose: () => void;
}
/** Состояние отмеченных правил: кого изменим, кого пропустим. */
export function StateDialog({ ids, mode, onClose }: Props) {
  const t = useT();
  const { rules } = useLists();
  const { setMode } = useRuleActions();
  const list = rules.filter((r) => ids.includes(r.id));
  const skip = (r: Rule) => {
    if (modeOf(r) === mode) return t(`rules.skip.${mode}`);
    return mode !== "off" && isBroken(r) ? t("rules.skip.broken") : null;
  };
  const go = list.filter((r) => skip(r) === null);
  return (
    <Confirm
      title={t("rules.stateTitle", { mode: t(`rules.mode.${mode}`), n: go.length })}
      action={t("rules.stateDo", { n: go.length })}
      onConfirm={() => {
        clearMarks();
        if (go.length)
          void setMode(
            go.map((r) => r.id),
            mode,
          );
      }}
      onClose={onClose}
    >
      {go.length > 0 && <NameList rules={go} />}
      {list.length > go.length && (
        <>
          <p>{t("rules.skip")}</p>
          <ul className="bk-del">
            {list.map((r) => skip(r) !== null && <li key={r.id}>{`«${r.name}» — ${skip(r)}`}</li>)}
          </ul>
        </>
      )}
    </Confirm>
  );
}
