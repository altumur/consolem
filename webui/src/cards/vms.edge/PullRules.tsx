import type { Rule } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { newRulePlace, rulePlace } from "../../form/storage/rulePlace";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { DayLegend, DayStrip } from "./DayStrip";

const TEMPLATES = [
  { id: "rgap", hours: "LLLLLLLLLPPLLLLLLLLLLLLL" },
  { id: "rsch", hours: "PPPPPPCCCCCCCCCCCCCCCCPP" },
  { id: "revt", hours: "CCCPCCCCPPCCCCCPCCCCCCCC" },
] as const;

/** «Репликация по правилам»: правила этого хранилища и шаблоны новых. */
export function PullRules({ rules }: { rules: readonly Rule[] }) {
  const t = useT();
  const { can } = useSystem();
  const go = useNav((s) => s.go);
  return (
    <section className="card">
      <div className="ch">{t("edge.rules")}</div>
      <div className="cb">
        <p className="sub er-rules-nt">{t("edge.rulesNote")}</p>
        {!can("listRules") ? (
          <p className="sub">{t("edge.rules.denied")}</p>
        ) : rules.length ? (
          <table className="er-tbl er-rules">
            <colgroup>
              <col />
              <col style={{ width: 170 }} />
              <col style={{ width: 110 }} />
              <col style={{ width: 150 }} />
            </colgroup>
            <thead>
              <tr>
                <th>{t("rec.rules.rule")}</th>
                <th>{t("rec.when")}</th>
                <th>{t("rec.rules.now")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id}>
                  <td className="er-ell" title={rule.name}>
                    <Icon name="zap" /> {rule.name}
                  </td>
                  <td>{t(`rec.rules.${rule.start}`)}</td>
                  <td>
                    <span className={rule.enabled ? "er-st ok" : "er-st off"}>
                      {t(rule.enabled ? "rec.rules.on" : "rec.rules.off")}
                    </span>
                  </td>
                  <td>
                    <Button small onClick={() => go(rulePlace(rule.id), { link: true })}>
                      {t("rec.rules.open")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="sub">{t("edge.rules.none")}</p>
        )}
        {can("createRule") && (
          <div className="er-rules-add">
            <span className="sub">{t("edge.rules.create")}</span>
            <div className="er-types">
              {TEMPLATES.map(({ id, hours }) => (
                <button
                  key={id}
                  type="button"
                  className="er-t er-t-rule"
                  onClick={() => go(newRulePlace(id), { link: true })}
                >
                  <b>{t(`edge.tpl.${id}`)}</b>
                  <DayStrip hours={hours} />
                  <small>{t(`edge.tpl.${id}.about`)}</small>
                  <small className="er-fit">
                    {t("edge.fit")} {t(`edge.tpl.${id}.fit`)}
                  </small>
                  <span className="er-t-go">
                    <Icon name="zap" /> {t("edge.rules.go")}
                  </span>
                </button>
              ))}
            </div>
            <DayLegend />
          </div>
        )}
      </div>
    </section>
  );
}
