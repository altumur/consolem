import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { nav, useNav } from "../../../core/nav/nav";
import { askNewRule } from "../../../core/nav/newRule";
import { rulePlace } from "../../../form/storage/rulePlace";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { ruleState } from "../../../form/rules/ruleState";
import type { RecordingRule } from "./useRecordingRules";

interface Props {
  unit: Unit;
  rules: RecordingRule[];
  /** Есть ли у камеры детекторы: без них движения нет */
  detects: boolean;
}

/** Новое правило: раздел «Автоматизация» открывает черновик с этой камерой. */
function NewRule({ unit, detects }: Omit<Props, "rules">) {
  const t = useT();
  const { kinds, can } = useSystem();
  const go = useNav((s) => s.go);
  const kind = kinds.get(unit.kind);
  if (!can("createRule")) return null;
  const records = kind?.actions?.some((a) => a.id === "record" && a.ruleAction) === true;
  const moves = kind?.events?.some((e) => e.id === "motion" && e.rule !== false) === true;
  // Отмена вернёт к записи камеры
  const create = (from: "mrec" | "record") =>
    askNewRule({
      start: "event",
      ...(from === "mrec" ? { from: "motion", template: "mrec" } : { from }),
      unit: unit.uid,
      note: from === "mrec" ? "rules.seed.event" : "rules.seed.camera",
      back: nav.getState().place,
    });
  return (
    <div className="er-rules-add">
      <span className="sub">{t("rec.rules.create")}</span>
      <div className="ca-when-add">
        {detects && records && moves && (
          <Button small onClick={() => create("mrec")}>
            <Icon name="zap" size={13} /> {t("rules.tpl.mrec")}
          </Button>
        )}
        {records && (
          <Button small onClick={() => create("record")}>
            <Icon name="zap" size={13} /> {t("rec.rules.withRecord")}
          </Button>
        )}
        {!detects && (
          <Button small onClick={() => go({ app: "hw", node: unit.uid, tab: "det" }, { link: true })}>
            {t("rec.rules.detector")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** «Запись по правилам». */
export function RecordingRules({ unit, rules, detects }: Props) {
  const t = useT();
  const go = useNav((s) => s.go);
  return (
    <>
      <p className="sub er-rules-nt">{t("rec.rules.note")}</p>
      <table className="er-tbl er-rules">
        <colgroup>
          <col />
          <col style={{ width: 240 }} />
          <col style={{ width: 130 }} />
          <col style={{ width: 150 }} />
        </colgroup>
        <thead>
          <tr>
            <th>{t("rec.rules.rule")}</th>
            <th>{t("rec.rules.what")}</th>
            <th>{t("rec.rules.now")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rules.map(({ rule, action }) => {
            const state = ruleState(rule);
            return (
              <tr key={rule.id}>
                <td className="er-ell" title={rule.name}>
                  <Icon name="zap" /> {rule.name}
                </td>
                <td className="er-ell">
                  {t(`rec.rules.${action}`)} · {t(`rec.rules.${rule.start}`)}
                </td>
                <td>
                  <span className={state === "on" ? "er-st ok" : "er-st off"} title={rule.status?.reason}>
                    {t(`rec.rules.${state}`)}
                  </span>
                </td>
                <td>
                  <Button small onClick={() => go(rulePlace(rule.id), { link: true })}>
                    {t("rec.rules.open")}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <NewRule unit={unit} detects={detects} />
    </>
  );
}
