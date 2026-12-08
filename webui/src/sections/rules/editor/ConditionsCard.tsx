import { useQuery } from "@tanstack/react-query";
import { putModes } from "../../../core/api/gen/contract";
import type { ObjectMode, Rule, RuleCondition, RuleContent } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { kindsWith } from "../catalog";
import { Card, IconButton } from "../parts";
import { useAct, useLists } from "../queries";
import { ScheduleSelect } from "../schedule/ScheduleSelect";
import { usePage } from "../view";
import { useWord, type RuleWords } from "../words";
import { TargetButton } from "./TargetButton";

interface Props {
  content: RuleContent;
  rule: Rule | null;
  words: RuleWords;
  error: string | undefined;
  onChange: (content: RuleContent) => void;
}
/** «При условии» и режимы, которые выключают правило. */
export function ConditionsCard({ content: c, rule, words, error, onChange }: Props) {
  const t = useT();
  const word = useWord();
  const reference = useQuery(referenceQuery).data;
  // Условие «режим» устарело: вместо него режим сам выключает правила
  const catalog = (reference?.ruleConditions ?? []).filter((x) => x.kind !== "mode");
  const any = c.condLogic === "any";
  const set = (conditions: RuleCondition[]) => onChange({ ...c, conditions });
  const fresh = (kind: string): RuleCondition =>
    catalog.find((x) => x.kind === kind)?.target ? { kind, target: null, value: true } : { kind };
  return (
    <Card title={t("rules.cond")} error={error}>
      {c.conditions.map((x, i) => (
        <div className="rl-row" key={i}>
          <div className="rl-n">{t(i === 0 ? "rules.if" : any ? "rules.sum.or" : "rules.sum.and")}</div>
          <div className="rl-f">
            <select
              aria-label={t("rules.condN", { n: i + 1 })}
              value={x.kind}
              onChange={(e) => set(c.conditions.with(i, fresh(e.target.value)))}
            >
              {!catalog.some((k) => k.kind === x.kind) && (
                <option value={x.kind}>{word(`rules.cond.${x.kind}`, x.kind)}</option>
              )}
              {catalog.map(({ kind }) => (
                <option key={kind} value={kind}>
                  {word(`rules.cond.${kind}`, kind)}
                </option>
              ))}
            </select>
          </div>
          <ConditionFields
            condition={x}
            rule={rule}
            words={words}
            n={i + 1}
            fromEvent={c.start === "event"}
            onChange={(next) => set(c.conditions.with(i, next))}
          />
          <IconButton icon="x" label={t("rules.remove")} onClick={() => set(c.conditions.toSpliced(i, 1))} />
        </div>
      ))}
      <div className="rl-foot">
        {catalog[0] && (
          <Button small onClick={() => set([...c.conditions, fresh(catalog[0]?.kind ?? "time")])}>
            {t("rules.addCond")}
          </Button>
        )}
        {c.conditions.length > 1 && reference?.ruleFeatures?.includes("condAny") && (
          <div className="rl-chips rl-logic" role="radiogroup" aria-label={t("rules.f.condLogic")}>
            {(["all", "any"] as const).map((x) => (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={(c.condLogic ?? "all") === x}
                className={(c.condLogic ?? "all") === x ? "stchip on" : "stchip"}
                onClick={() => onChange({ ...c, condLogic: x })}
              >
                <span className="stchip-lab">{t(`rules.cond.logic.${x}`)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {rule && <ModeFlags rule={rule} />}
      <p className="sub">{t(any ? "rules.cond.anyHint" : "rules.cond.hint")}</p>
    </Card>
  );
}

interface FieldsProps {
  condition: RuleCondition;
  rule: Rule | null;
  words: RuleWords;
  n: number;
  fromEvent: boolean;
  onChange: (c: RuleCondition) => void;
}
function ConditionFields({ condition: c, rule, words, n, fromEvent, onChange }: FieldsProps) {
  const t = useT();
  const word = useWord();
  const { kinds } = useSystem();
  const desc = useQuery(referenceQuery).data?.ruleConditions.find((x) => x.kind === c.kind);
  if (c.kind === "time")
    return (
      <div className="rl-f">
        <ScheduleSelect
          label={t("rules.cond.time")}
          value={c.scheduleId ?? ""}
          ruleId={rule?.id ?? null}
          onChange={(scheduleId) => onChange({ ...c, scheduleId })}
        />
      </div>
    );
  return (
    <>
      <div className="rl-f">
        <TargetButton
          target={c.target ?? null}
          kinds={kindsWith(kinds, desc?.implements)}
          words={words}
          fromEvent={fromEvent}
          onChange={(target) => onChange({ ...c, target })}
        />
      </div>
      <div className="rl-f">
        <select
          aria-label={t("rules.condState", { n })}
          value={c.value === false ? "no" : "yes"}
          onChange={(e) => onChange({ ...c, value: e.target.value === "yes" })}
        >
          {(["yes", "no"] as const).map((x) => (
            <option key={x} value={x}>
              {word(`rules.cond.${c.kind}.is.${x}`, t(`common.${x}`))}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

/** Режимы, которые выключают правило. Правит документ режимов, поэтому сразу. */
function ModeFlags({ rule }: { rule: Rule }) {
  const t = useT();
  const { can } = useSystem();
  const { modes, modesVersion, current } = useLists();
  const { open } = usePage();
  const act = useAct();
  if (!modes.length) return null;
  const toggle = (m: ObjectMode) => {
    const off = m.off ?? { all: false, ruleIds: [] };
    const ruleIds = off.ruleIds.includes(rule.id)
      ? off.ruleIds.filter((id) => id !== rule.id)
      : [...off.ruleIds, rule.id];
    const items = modes.map((x) => (x.id === m.id ? { ...x, off: { ...off, ruleIds } } : x));
    void act(["modes", "rules"], () => putModes({ items }, ifMatch(modesVersion)));
  };
  return (
    <fieldset className="rl-tags">
      <legend>{t("rules.offModes")}</legend>
      {modes.map((m) => (
        <label className="um-ck" key={m.id}>
          <input
            type="checkbox"
            checked={m.off?.all === true || (m.off?.ruleIds.includes(rule.id) ?? false)}
            disabled={m.off?.all === true || !can("putModes")}
            onChange={() => toggle(m)}
          />
          <span className="sch-sw" style={{ background: m.color ?? "var(--mu)" }} />
          <span>
            {m.name} {m.off?.all && <span className="sub">{t("rules.offModes.all")}</span>}
            {current?.modeId === m.id && <span className="sub">{t("rules.offModes.now")}</span>}
          </span>
        </label>
      ))}
      <p className="sub">
        {t("rules.offModes.hint")}{" "}
        <button type="button" className="lk" onClick={() => open({ type: "modes" })}>
          {t("rules.modes")}
        </button>
      </p>
    </fieldset>
  );
}
