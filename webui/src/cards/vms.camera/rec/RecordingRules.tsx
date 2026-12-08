import type { Rule } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useNav } from "../../../core/nav/nav";
import { rulePlace } from "../../../form/storage/rulePlace";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import type { RecordingRule } from "./useRecordingRules";

const BROKEN = ["refused", "unfit"];
function stateOf({ enabled, logOnly, status }: Rule) {
  if (!enabled || status?.state === "off") return "off";
  if (BROKEN.includes(status?.state ?? "")) return "error";
  return logOnly ? "logOnly" : "on";
}

/** «Запись по правилам». */
export function RecordingRules({ rules }: { rules: RecordingRule[] }) {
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
            const state = stateOf(rule);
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
    </>
  );
}
