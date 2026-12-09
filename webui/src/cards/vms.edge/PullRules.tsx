import type { Rule } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { nav, useNav } from "../../core/nav/nav";
import type { FrameSkip } from "../../form/storage/edge";
import { pullRule, rulePlace } from "../../form/storage/rulePlace";
import { flatSteps } from "../../form/storage/rules";
import type { EdgeDevice } from "../../form/storage/useEdgeDevices";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { DayLegend, DayStrip } from "./DayStrip";
import { useFramesText } from "./useReplication";

const TEMPLATES = [
  { id: "rgap", hours: "LLLLLLLLLPPLLLLLLLLLLLLL" },
  { id: "rsch", hours: "PPPPPPCCCCCCCCCCCCCCCCPP" },
  { id: "revt", hours: "CCCPCCCCPPCCCCCPCCCCCCCC" },
] as const;
const PERIODS = ["offline", "whole", "last", "event"] as const;

/** Что правило забирает с устройства. */
function periodOf(rule: Rule) {
  for (const s of flatSteps(rule.steps)) {
    if (!("params" in s) || !("action" in s) || s.action !== "replicate") continue;
    const { period } = s.params as Record<string, unknown>;
    return PERIODS.find((p) => p === period);
  }
  return undefined;
}

interface Props {
  device: EdgeDevice;
  frameSkip: FrameSkip;
  rules: readonly Rule[];
}
/** «Репликация по правилам»: правила этого хранилища и шаблоны новых. */
export function PullRules({ device, frameSkip, rules }: Props) {
  const t = useT();
  const { can } = useSystem();
  const go = useNav((s) => s.go);
  const framesText = useFramesText();
  const cameras = device.cameras.map((c) => c.uid);
  const what = (rule: Rule) => {
    const period = periodOf(rule);
    return [period ? t(`edge.period.${period}`) : "—", frameSkip !== "none" && framesText(frameSkip).toLowerCase()]
      .filter(Boolean)
      .join(" · ");
  };
  return (
    <section className="card">
      <div className="ch">
        {t("edge.rules")}
        {can("listRules") && (
          <span className="sub" style={{ fontWeight: 400 }}>
            {rules.length}
          </span>
        )}
      </div>
      <div className="cb">
        <p className="sub er-rules-nt">{t("edge.rulesNote.full")}</p>
        {!can("listRules") ? (
          <p className="sub">{t("edge.rules.denied")}</p>
        ) : rules.length ? (
          <table className="er-tbl er-rules">
            <colgroup>
              <col />
              <col style={{ width: 260 }} />
              <col style={{ width: 110 }} />
              <col style={{ width: 150 }} />
            </colgroup>
            <thead>
              <tr>
                <th>{t("rec.rules.rule")}</th>
                <th>{t("edge.rules.what")}</th>
                <th>{t("rec.rules.now")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id}>
                  <td className="er-ell" title={rule.name}>
                    <Icon name="zap" size={14} /> {rule.name}
                  </td>
                  <td className="er-ell" title={what(rule)}>
                    {what(rule)}
                  </td>
                  <td>
                    <span className={rule.enabled ? "er-st ok" : "er-st off"}>
                      {t(rule.enabled ? "edge.rules.on" : "edge.rules.off")}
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
          <p className="sub">{t(`edge.rules.none.${device.onRecorder ? "recorder" : "card"}`)}</p>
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
                  onClick={() => pullRule(id, cameras, "rules.seed.edge", nav.getState().place)}
                >
                  <b>{t(`edge.tpl.${id}`)}</b>
                  <DayStrip hours={hours} />
                  <small>{t(`edge.tpl.${id}.${device.onRecorder ? "recorder" : "camera"}`)}</small>
                  <small className="er-fit">{`${t("edge.fit")} ${t(`edge.tpl.${id}.fit`)}`}</small>
                  <small className="er-ax">{t(`edge.tpl.${id}.axxon`)}</small>
                  <span className="er-t-go">
                    <Icon name="zap" size={13} /> {t("edge.rules.go")}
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
