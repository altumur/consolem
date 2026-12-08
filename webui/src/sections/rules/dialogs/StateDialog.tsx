import type { Rule } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useDeletions } from "../../../core/deletion/deletion";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { Icon } from "../../../ui/Icon";
import { isBroken, modeOf, type RuleMode } from "../model";
import { useLists } from "../queries";
import { useRuleActions } from "../useRuleActions";
import { clearMarks } from "../view";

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
  const pending = useDeletions();
  const list = rules.filter((r) => ids.includes(r.id));
  const skip = (r: Rule) => {
    if (pending.some((p) => p.ids.includes(r.id))) return t("rules.skip.pending");
    if (modeOf(r) === mode) return t(`rules.skip.${mode}`);
    return mode !== "off" && isBroken(r) ? t("rules.skip.broken") : null;
  };
  const go = list.filter((r) => skip(r) === null).map((r) => r.id);
  const apply = () => {
    onClose();
    clearMarks();
    void setMode(go, mode);
  };
  return (
    <Dialog
      wide
      title={t("rules.stateTitle", { mode: t(`rules.stateVerb.${mode}`), n: list.length })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.back")}</Button>
          <Button primary disabled={!go.length} onClick={apply}>
            {t("rules.stateDo", { n: go.length })}
          </Button>
        </>
      }
    >
      <table className="bk-table">
        <thead>
          <tr>
            <th>#</th>
            <th>{t("rules.over.rule")}</th>
            <th>{t("rules.stateWas")}</th>
            <th>{t("rules.stateNow")}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r, i) => (
            <tr key={r.id}>
              <td className="bk-num">{i + 1}</td>
              <td>{r.name}</td>
              <td className="bk-note">{t(`rules.mode.${modeOf(r)}`)}</td>
              <td>
                {skip(r) === null ? <b>{t(`rules.mode.${mode}`)}</b> : <span className="bk-note">{skip(r)}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {go.length < list.length && (
        <div className="nt bk-warn">
          <Icon name="triangle-alert" /> {t("rules.skip")}
        </div>
      )}
    </Dialog>
  );
}
