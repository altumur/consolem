import { useQuery } from "@tanstack/react-query";
import { useWord } from "../../../core/i18n/useWord";
import type { RuleEscalate, RuleStep } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { asFields, type Entry } from "../../../form/schema";
import { Button } from "../../../ui/Button";
import { kindsWith } from "../catalog";
import type { ControlStep } from "../model";
import { IconButton, NumberInput } from "../parts";

import { RoleSelect } from "./RoleSelect";
import { ParamGrid } from "./ParamGrid";
import type { StepContext } from "./context";
import { TargetButton } from "./TargetButton";
import { TemplateField } from "./TemplateField";
import { TriggerFields } from "./TriggerFields";

type Props = StepContext & { step: ControlStep; onChange: (step: RuleStep) => void };

/** Поля шага хода выполнения: ждать, спросить, проверить… */
export function ControlFields({ step, onChange, content, words }: Props) {
  const t = useT();
  const word = useWord();
  const { kinds } = useSystem();
  const checks = useQuery(referenceQuery).data?.ruleChecks ?? [];
  const fromEvent = content.start === "event";
  const sec = (value: number, max: number, set: (n: number) => void) => (
    <div className="rl-f rl-sec">
      <NumberInput label={t("rules.seconds")} min={1} max={max} value={value} onChange={set} /> {t("rules.sec")}
    </div>
  );
  switch (step.control) {
    case "wait":
    case "after":
      return sec(step.sec, 86400, (n) => onChange({ ...step, sec: n }));
    case "waitEvent":
      return (
        <>
          <TriggerFields
            label={t("rules.waitedEvent")}
            trigger={step.event}
            words={words}
            fromEvent={fromEvent}
            onChange={(event) => onChange({ ...step, event })}
          />
          {sec(step.sec, 3600, (n) => onChange({ ...step, sec: n }))}
        </>
      );
    case "ask":
      return (
        <>
          <RoleSelect
            label={t("rules.role")}
            value={step.roleId}
            onChange={(roleId) => onChange({ ...step, roleId })}
          />
          {sec(step.sec, 3600, (n) => onChange({ ...step, sec: n }))}
          <div className="rl-f">
            <select
              aria-label={t("rules.ask.default")}
              value={step.default}
              onChange={(e) => onChange({ ...step, default: e.target.value === "yes" ? "yes" : "no" })}
            >
              <option value="yes">{t("rules.ask.defaultYes")}</option>
              <option value="no">{t("rules.ask.defaultNo")}</option>
            </select>
          </div>
          <div className="rl-f rl-tplf" style={{ order: 1 }}>
            <TemplateField
              schema={{ "x-label": { text: t("rules.ask.text") } }}
              required
              value={step.text}
              onChange={(text) => onChange({ ...step, text })}
            />
          </div>
        </>
      );
    case "escalate":
      return <Escalate step={step} onChange={onChange} />;
    case "check": {
      const desc = checks.find((c) => c.what === step.what);
      return (
        <>
          <div className="rl-f">
            <select
              aria-label={t("rules.check.what")}
              value={step.what}
              onChange={(e) => {
                const next = checks.find((c) => c.what === e.target.value);
                const { control, target, yes, no, depthSec = 3600 } = step;
                onChange({ control, target, yes, no, what: e.target.value, ...(next?.depth && { depthSec }) });
              }}
            >
              {!desc && <option value={step.what}>{step.what}</option>}
              {checks.map((c) => (
                <option key={c.what} value={c.what}>
                  {word(`rules.check.${c.what}`, c.what)}
                </option>
              ))}
            </select>
          </div>
          <div className="rl-f">
            <TargetButton
              target={step.target}
              kinds={kindsWith(kinds, desc?.implements)}
              words={words}
              fromEvent={fromEvent}
              onChange={(target) => onChange({ ...step, target })}
            />
          </div>
          {desc?.depth && sec(step.depthSec ?? 3600, 86400, (depthSec) => onChange({ ...step, depthSec }))}
          <ParamGrid
            fields={(desc?.fields ?? []).map((f): Entry => [f.id, asFields(f.schema)])}
            required={desc?.fields?.filter((f) => !f.optional).map((f) => f.id) ?? []}
            values={step.params ?? {}}
            onChange={(params) => onChange({ ...step, params })}
          />
        </>
      );
    }
    case "abort":
      return null;
  }
}

const LEVELS_MAX = 5;
function Escalate({ step, onChange }: { step: RuleEscalate; onChange: (s: RuleEscalate) => void }) {
  const t = useT();
  const { levels } = step;
  const set = (next: RuleEscalate["levels"]) => onChange({ ...step, levels: next });
  return (
    <div className="rl-lv" style={{ order: 1 }}>
      {levels.map((level, i) => (
        <div className="rl-lvr" key={i} role="group" aria-label={t("rules.esc.level", { n: i + 1 })}>
          <span className="sub">{t("rules.esc.level", { n: i + 1 })}</span>
          <RoleSelect
            label={t("rules.role")}
            value={level.roleId}
            onChange={(roleId) => set(levels.with(i, { ...level, roleId }))}
          />
          <select
            aria-label={t("rules.esc.via")}
            value={level.via}
            onChange={(e) => set(levels.with(i, { ...level, via: e.target.value as typeof level.via }))}
          >
            {(["client", "tg", "email"] as const).map((v) => (
              <option key={v} value={v}>
                {t(`rules.via.${v}`)}
              </option>
            ))}
          </select>
          <span className="rl-dflt">
            {t("rules.esc.wait")}
            <NumberInput
              label={t("rules.esc.waitMin")}
              min={1}
              max={1440}
              value={level.waitMin}
              onChange={(waitMin) => set(levels.with(i, { ...level, waitMin }))}
            />
            {t("rules.min")}
          </span>
          <IconButton
            icon="x"
            label={t("rules.esc.remove", { n: i + 1 })}
            disabled={levels.length === 1}
            onClick={() => set(levels.toSpliced(i, 1))}
          />
        </div>
      ))}
      <div className="rl-lvr">
        <Button
          small
          disabled={levels.length >= LEVELS_MAX}
          onClick={() => set([...levels, { roleId: null, via: "client", waitMin: 5 }])}
        >
          {t("rules.esc.add")}
        </Button>
        <select
          aria-label={t("rules.esc.stop")}
          value={step.stop}
          onChange={(e) => onChange({ ...step, stop: e.target.value === "reset" ? "reset" : "ack" })}
        >
          <option value="ack">{t("rules.esc.stop.ack")}</option>
          <option value="reset">{t("rules.esc.stop.reset")}</option>
        </select>
      </div>
    </div>
  );
}
