import { useQuery } from "@tanstack/react-query";
import { reorderRules } from "../../../core/api/gen/contract";
import type { Rule, RuleContent } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { toast } from "../../../ui/toasts";
import { sharing } from "../audit";
import { firstEvent, newTrigger, type EventOption } from "../catalog";
import { modeOf, moved, withTriggers, withWindow } from "../model";
import { Card, IconButton, NumberInput } from "../parts";
import { useAct, useLists } from "../queries";
import { usePage } from "../view";
import type { RuleWords } from "../words";
import { TriggerFields } from "./TriggerFields";

interface Props {
  content: RuleContent;
  rule: Rule | null;
  words: RuleWords;
  error: string | undefined;
  onChange: (content: RuleContent) => void;
}
/** «Если»: события, которые запускают правило. */
export function TriggersCard({ content: c, rule, words, error, onChange }: Props) {
  const t = useT();
  const features = useQuery(referenceQuery).data?.ruleFeatures ?? [];
  const any = c.whenLogic === "any";
  const first = firstEvent(words.events);
  const add = (o: EventOption) => {
    // Второе событие обычно значит «или»
    const both = c.triggers.length === 1 && !c.windowSec && features.includes("whenAny");
    onChange(withTriggers({ ...c, ...(both && { whenLogic: "any" }) }, [...c.triggers, newTrigger(o)]));
  };
  return (
    <Card title={t("rules.when")} error={error}>
      {c.triggers.map((x, i) => (
        <div className="rl-row" key={i}>
          <div className="rl-n">{t(i === 0 ? "rules.if" : any ? "rules.sum.or" : "rules.sum.and")}</div>
          <TriggerFields
            label={t("rules.eventN", { n: i + 1 })}
            trigger={x}
            words={words}
            onChange={(next) => onChange(withTriggers(c, c.triggers.with(i, next)))}
          />
          <IconButton
            icon="x"
            label={t("rules.remove")}
            onClick={() => onChange(withTriggers(c, c.triggers.toSpliced(i, 1)))}
          />
        </div>
      ))}
      <div className="rl-foot">
        {first && (
          <Button small onClick={() => add(first)}>
            {t("rules.addEvent")}
          </Button>
        )}
      </div>
      {c.triggers.length > 1 && (
        <>
          {features.includes("whenAny") && (
            <div className="rl-chips rl-logic" role="radiogroup" aria-label={t("rules.f.whenLogic")}>
              {(["any", "all"] as const).map((x) => (
                <button
                  key={x}
                  type="button"
                  role="radio"
                  aria-checked={(c.whenLogic ?? "all") === x}
                  className={(c.whenLogic ?? "all") === x ? "stchip on" : "stchip"}
                  onClick={() => onChange(withWindow({ ...c, whenLogic: x }))}
                >
                  <span className="stchip-lab">{t(`rules.when.${x}`)}</span>
                </button>
              ))}
            </div>
          )}
          {!any && (
            <div className="rl-foot">
              <span className="rl-win">
                {t("rules.within")}
                <NumberInput
                  label={t("rules.f.window")}
                  min={1}
                  max={3600}
                  value={c.windowSec}
                  onChange={(windowSec) => onChange({ ...c, windowSec })}
                />
                {t("rules.sec")}
              </span>
            </div>
          )}
          <p className="sub">{t(any ? "rules.when.anyHint" : "rules.when.allHint")}</p>
        </>
      )}
      <label className="rl-flag">
        <input
          type="checkbox"
          checked={c.runMode === "manual"}
          onChange={() => onChange({ ...c, runMode: c.runMode === "manual" ? "always" : "manual" })}
        />{" "}
        {t("rules.f.manualOnly")}
      </label>
      {rule && <Order rule={rule} content={c} />}
    </Card>
  );
}

/** Кто ещё слышит это событие и в каком порядке правила выполняются. */
function Order({ rule, content }: { rule: Rule; content: RuleContent }) {
  const t = useT();
  const { can } = useSystem();
  const { rules } = useLists();
  const { open } = usePage();
  const act = useAct();
  const list = sharing(rule.id, content, rules);
  if (!list.length) return null;
  const at = list.findIndex((r) => r.id === rule.id);
  const orders = list.map((r) => r.order);
  // Места те же, меняется, кто на каком
  const write = async (order: readonly Rule[]) => {
    const items = order.flatMap((r, i) => {
      const place = orders[i];
      return place === undefined ? [] : [{ ruleId: r.id, version: r.version, order: place }];
    });
    return act(["rules"], () => reorderRules({ items }));
  };
  const move = async (by: number) => {
    const done = await write(moved(list, at, by));
    if (!done) return;
    const fresh = new Map(done.value.items.map((r) => [r.id, r]));
    toast(t("rules.order.done"), {
      label: t("common.undo"),
      run: () => void write(list.map((r) => fresh.get(r.id) ?? r)),
    });
  };
  return (
    <div className="rl-ord">
      <b>{t("rules.order.title", { n: list.length - 1 })}</b>
      <ol className="rl-ordl">
        {list.map((r) =>
          r.id === rule.id ? (
            <li key={r.id} className="cur">
              {r.name} <span className="sub">{t("rules.order.this")}</span>{" "}
              {can("reorderRules") && (
                <>
                  <IconButton icon="arrow-up" label={t("rules.up")} disabled={at === 0} onClick={() => void move(-1)} />
                  <IconButton
                    icon="arrow-down"
                    label={t("rules.down")}
                    disabled={at === list.length - 1}
                    onClick={() => void move(1)}
                  />
                </>
              )}
            </li>
          ) : (
            <li key={r.id}>
              <button type="button" className="lk" onClick={() => open({ type: "rule", id: r.id })}>
                {r.name}
              </button>{" "}
              <span className="sub">{`· ${t(`rules.mode.${modeOf(r)}`)}`}</span>
            </li>
          ),
        )}
      </ol>
      <p className="sub">{t("rules.order.hint")}</p>
    </div>
  );
}
