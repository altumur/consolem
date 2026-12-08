import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { Icon } from "../../../ui/Icon";
import { editWizard, type WizardDraft } from "./draft";
import { needsLine } from "./plan";
import { ZoneText } from "./SetupStep";
import type { WizardPlan } from "./usePlan";

/** Шаг «Проверка»: всё, что произойдёт. Ничего ещё не записано. */
export function EndStep({ draft, plan }: { draft: WizardDraft; plan: WizardPlan }) {
  const t = useT();
  const text = useText();
  const { fit, skipped, choice, schema } = plan;
  const ruleText = useRuleText(draft, plan);
  if (!choice) return null;
  const noLine = fit.filter((c) => needsLine(choice, draft.zones[c.uid])).length;
  const changed = Object.keys(draft.values).map((name) => text(schema.properties?.[name]?.["x-label"]) || name);
  return (
    <section className="cp-col">
      <div className="cp-scroll">
        <p className="dc-total">{t("det.wz.total", { n: fit.length, cameras: fit.length })}</p>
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
        <p className="sub dc-note">
          {changed.length ? t("det.wz.detChanged", { names: changed.join(", ") }) : t("det.wz.detSame")}
        </p>
        <div className="dc-sec" style={{ marginBlockStart: 12 }}>
          {t("det.wz.ruleOn")}
        </div>
        <p className="sub dc-note">{ruleText}</p>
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

function useRuleText({ rule }: WizardDraft, { events, rules, withRules }: WizardPlan): string {
  const t = useT();
  if (!events.length || !withRules) return t("det.wz.noRule");
  if (rule.mode === "none") return t("det.wz.withoutRule");
  if (rule.mode === "add") {
    const picked = rules.find((r) => r.id === rule.pick);
    return picked ? t("det.wz.toRule", { name: picked.name }) : t("det.wz.notPicked");
  }
  const action = t(rule.mode === "alarm" ? "det.wz.alarm" : "det.wz.record");
  const length = rule.minutes === null ? t("det.wz.whileEvent") : t("det.wz.minutes", { n: rule.minutes });
  return [events.map((e) => e.label).join(", "), action, length].join(" · ");
}
