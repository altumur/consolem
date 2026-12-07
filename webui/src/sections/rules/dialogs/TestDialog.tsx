import { useState } from "react";
import { useIntl } from "react-intl";
import { testRule } from "../../../core/api/gen/contract";
import type { RuleContent, RuleFire, RuleTestRequest, RuleTrigger } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { toast } from "../../../ui/toasts";
import { TriggerFields } from "../editor/TriggerFields";
import { FireTrace } from "../FireTrace";
import { useAct } from "../queries";
import { dateOf, iso } from "../schedule/math";
import { usePage } from "../view";
import { traceUnits, useTraceText } from "../useTraceText";
import { useRuleWords, useUnits } from "../words";
import { Branches } from "./Branches";
import { Option } from "./Options";

const CANDIDATES = 6;
interface Props {
  /** null — правила на сервере ещё нет */
  ruleId: string | null;
  content: RuleContent;
  fires: RuleFire[];
  onClose: () => void;
}
/** «Проверить»: пробный запуск на сервере, ничего не выполняет. */
export function TestDialog({ ruleId, content, fires, onClose }: Props) {
  const t = useT();
  const intl = useIntl();
  const act = useAct();
  const { openTab } = usePage();
  const past = fires.filter((f) => f.events.length).slice(0, CANDIDATES);
  const [byHand, setByHand] = useState(!past.length);
  const [picked, setPicked] = useState(0);
  const [rows, setRows] = useState<RuleTrigger[]>(content.triggers);
  const [time, setTime] = useState("");
  const [branches, setBranches] = useState<Record<string, string>>({});
  const [result, setResult] = useState<RuleFire | null>(null);
  const words = useRuleWords([{ ...content, triggers: [...content.triggers, ...rows] }]);
  const all = result ? [...past, result] : past;
  const units = useUnits(traceUnits(all));
  const text = useTraceText(words, (uid) => units.get(uid)?.name ?? words.unit(uid));

  const events = (): RuleTestRequest["events"] => {
    if (content.start !== "event") return [];
    if (!byHand)
      return (past[picked]?.events ?? []).map(({ source, event, match, deviceId }) => ({
        source,
        event,
        match,
        deviceId,
      }));
    return rows.map(({ source, event, match, target }) => {
      const first = target?.include[0];
      return { source, event, match, deviceId: first && !first.area ? first.uid : null };
    });
  };
  const send = (log: boolean) => {
    const at = dateOf(iso(new Date()));
    const [h = 0, m = 0] = time.split(":").map(Number);
    at.setHours(h, m);
    return act(log ? ["ruleFires"] : [], () =>
      testRule({ ruleId, rule: content, events: events(), at: time ? at.toISOString() : null, branches, log }),
    );
  };
  const run = async () => {
    const res = await send(false);
    if (res) setResult(res.value);
  };
  const record = async () => {
    if (!ruleId || !(await send(true))) return;
    onClose();
    openTab({ type: "rule", id: ruleId }, "runs");
    toast(t("rules.testLogged"));
  };
  return (
    <Dialog
      wide
      title={t("rules.testTitle", { name: content.name })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.close")}</Button>
          {result ? (
            <>
              <Button primary={!ruleId} onClick={() => setResult(null)}>
                {t("rules.testEdit")}
              </Button>
              {ruleId && (
                <Button primary onClick={() => void record()}>
                  {t("rules.testLog")}
                </Button>
              )}
            </>
          ) : (
            <Button primary onClick={() => void run()}>
              {t("rules.testDo")}
            </Button>
          )}
        </>
      }
    >
      {result ? (
        <>
          <p className="sub">{t("rules.testWhen", { time: intl.formatTime(result.at) })}</p>
          <FireTrace fire={result} text={text} />
          <div className="nt">
            <b>{t("rules.testOnly")}</b>
          </div>
        </>
      ) : (
        <>
          {content.start === "event" && (
            <>
              <div className="rl-h">{t("rules.testSource")}</div>
              <div className="rl-opts" role="radiogroup" aria-label={t("rules.testSource")}>
                <Option
                  name="source"
                  on={!byHand}
                  disabled={!past.length}
                  title={t("rules.testPast")}
                  sub={t(past.length ? "rules.testPastSub" : "rules.testNoPast")}
                  onPick={() => setByHand(false)}
                />
                <Option
                  name="source"
                  on={byHand}
                  title={t("rules.testHand")}
                  sub={t("rules.testHandSub")}
                  onPick={() => setByHand(true)}
                />
              </div>
              {byHand ? (
                rows.map((row, i) => (
                  <div key={i} className="rl-row">
                    <TriggerFields
                      label={t("rules.f.triggerN", { n: i + 1 })}
                      trigger={row}
                      words={words}
                      onChange={(next) => setRows(rows.with(i, next))}
                    />
                  </div>
                ))
              ) : (
                <div className="rl-cands">
                  {past.map((f, i) => (
                    <label key={f.id} className="rl-pk rl-cand">
                      <input type="radio" name="past" checked={i === picked} onChange={() => setPicked(i)} />
                      <span>
                        {`${intl.formatDate(f.at, { dateStyle: "short", timeStyle: "medium" })} · ${text.started(f)}`}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
          <Branches steps={content.steps} words={words} value={branches} onChange={setBranches} />
          <div className="g">
            <div>
              <label htmlFor="rules-test-time">{t("rules.testTime")}</label>
              <input id="rules-test-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          <p className="sub">{t("rules.testHint")}</p>
        </>
      )}
    </Dialog>
  );
}
