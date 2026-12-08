import { FormattedMessage } from "react-intl";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { useValueText } from "../../useValueText";
import { Icon } from "../../../ui/Icon";
import { editWizard, type WizardDraft } from "./draft";
import { needsLine } from "./plan";
import { ZoneText } from "./SetupStep";
import { plannedRules, useRuleParts } from "./ruleParts";
import type { WizardPlan } from "./usePlan";

/** Шаг «Проверка»: всё, что произойдёт. Ничего ещё не записано. */
export function EndStep({ draft, plan }: { draft: WizardDraft; plan: WizardPlan }) {
  const t = useT();
  const text = useText();
  const { fit, skipped, choice, schema } = plan;
  const valueText = useValueText();
  const { Plan } = useRuleParts();
  const ruleText = useRuleText(draft, plan);
  if (!choice) return null;
  const noLine = fit.filter((c) => needsLine(choice, draft.zones[c.uid])).length;
  const changed = Object.entries(draft.values).map(([name, value]) => {
    const field = schema.properties?.[name] ?? {};
    return `${text(field["x-label"]) || name}: ${valueText(field, value)}`;
  });
  return (
    <section className="cp-col">
      <div className="cp-scroll">
        <p className="dc-total">
          <FormattedMessage
            id="det.wz.totalBold"
            values={{ n: fit.length, cameras: fit.length, b: (text) => <b>{text}</b> }}
          />
        </p>
        {[...skipped].map(([reason, n]) => (
          <div className="dc-plan-s" key={reason}>
            {t("det.wz.skip", { name: choice.name, n, reason })}
          </div>
        ))}
        <table className="bk-table">
          <thead>
            <tr>
              <th>{"#"}</th>
              <th>{t("det.wz.camera")}</th>
              <th>{t("det.main")}</th>
              <th>{t("det.wz.zone")}</th>
            </tr>
          </thead>
          <tbody>
            {fit.map((c, i) => (
              <tr key={c.uid}>
                <td className="bk-num">{i + 1}</td>
                <td>{c.name}</td>
                <td>{choice.name}</td>
                <td>
                  <ZoneText camera={c.uid} choice={choice} draft={draft} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {noLine > 0 && (
          <div className="nt bk-warn">
            <Icon name="triangle-alert" /> {t("det.wz.noLine", { n: noLine })}
          </div>
        )}
        <div className="dc-sec" style={{ marginBlockStart: 12 }}>
          {t("det.wz.detProps")}
        </div>
        <div className="dc-plan">
          <div>{choice.name}</div>
          <div className="dc-plan-s">{changed.join("; ") || t("det.wz.detSame")}</div>
        </div>
        <div className="dc-sec" style={{ marginBlockStart: 12 }}>
          {t("det.wz.ruleOn")}
        </div>
        {ruleText === null ? <Plan rules={plannedRules(draft, plan)} /> : <p className="sub dc-note">{ruleText}</p>}
        <label className="dc-on">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => editWizard(() => ({ enabled: e.target.checked }))}
          />
          <span>{t("det.wz.enable")}</span>
        </label>
      </div>
    </section>
  );
}

function useRuleText({ rule }: WizardDraft, { events, rules, withRules }: WizardPlan): string | null {
  const t = useT();
  if (!events.length || !withRules) return t("det.wz.noRule");
  if (rule.mode === "none") return t("det.wz.withoutRule");
  if (rule.mode === "add") {
    const picked = rules.find((r) => r.id === rule.pick);
    return picked ? t("det.wz.toRule", { name: picked.name }) : t("det.wz.notPicked");
  }
  return null;
}
