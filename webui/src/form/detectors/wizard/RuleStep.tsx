import type { ReactNode } from "react";
import { useT } from "../../../core/i18n/I18n";
import { editWizard, type RuleChoice, type WizardDraft } from "./draft";
import type { WizardPlan } from "./usePlan";

const MINUTES = [5, 10, 30, 60];
const put = (change: Partial<RuleChoice>) => editWizard(({ rule }) => ({ rule: { ...rule, ...change } }));

/** Шаг «Правило»: что делать, когда детектор сработает. */
export function RuleStep({ draft: { rule }, plan }: { draft: WizardDraft; plan: WizardPlan }) {
  const t = useT();
  const { events, rules } = plan;
  const option = (mode: RuleChoice["mode"], title: string, about: string, more?: ReactNode) => (
    <>
      <label className={rule.mode === mode ? "rl-opt on" : "rl-opt"}>
        <input type="radio" name="detRule" checked={rule.mode === mode} onChange={() => put({ mode })} />
        <span>
          <b>{title}</b>
          <small>{about}</small>
        </span>
      </label>
      {rule.mode === mode && more}
    </>
  );
  const length = (
    <div className="dc-sub dc-rec">
      <select
        aria-label={t("det.wz.length")}
        value={rule.minutes ?? ""}
        onChange={(e) => put({ minutes: e.target.value === "" ? null : Number(e.target.value) })}
      >
        {MINUTES.map((n) => (
          <option key={n} value={n}>
            {t("det.wz.minutes", { n })}
          </option>
        ))}
        {events.every((e) => e.ends) && <option value="">{t("det.wz.whileEvent")}</option>}
      </select>
    </div>
  );
  return (
    <section className="cp-col">
      <div className="cp-scroll">
        <div className="dc-sec">{t("det.wz.if")}</div>
        {events.map((e) => (
          <div className="dc-plan" key={e.event}>
            {e.label}
          </div>
        ))}
        {events.length > 1 && <p className="sub dc-note">{t("det.wz.rulesAbout", { n: events.length })}</p>}
        <div className="dc-sec" style={{ marginBlockStart: 14 }}>
          {t("det.wz.then")}
        </div>
        <div className="dc-opts" role="radiogroup" aria-label={t("det.wz.then")}>
          {option("record", t("det.wz.record"), t("det.wz.recordAbout"), length)}
          {option("alarm", t("det.wz.alarm"), t("det.wz.alarmAbout"), length)}
          {rules.length > 0 &&
            option(
              "add",
              t("det.wz.addTo"),
              t("det.wz.addToAbout"),
              <div className="dc-sub">
                <select
                  aria-label={t("det.wz.rule")}
                  value={rule.pick ?? ""}
                  onChange={(e) => put({ pick: e.target.value || null })}
                >
                  <option value="">{t("det.wz.pickRule")}</option>
                  {rules.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
                <p className="sub dc-note">{t("det.wz.addToHelp")}</p>
              </div>,
            )}
          {option("none", t("det.wz.nothing"), t("det.wz.nothingAbout"))}
        </div>
      </div>
    </section>
  );
}
