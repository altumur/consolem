import type { RuleStep } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import type { ControlStep } from "../model";
import { NumberInput } from "../parts";
import { CheckFields } from "./CheckFields";
import type { StepContext } from "./context";
import { EscalateFields } from "./EscalateFields";
import { RoleSelect } from "./RoleSelect";
import { TemplateField } from "./TemplateField";
import { TriggerFields } from "./TriggerFields";

type Props = StepContext & { step: ControlStep; onChange: (step: RuleStep) => void };

/** Поля шага хода выполнения: ждать, спросить, проверить… */
export function ControlFields({ step, onChange, ...ctx }: Props) {
  const t = useT();
  const sec = (value: number, set: (n: number) => void) => (
    <div className="rl-f rl-sec">
      <NumberInput label={t("rules.seconds")} min={1} max={3600} free value={value} onChange={set} /> {t("rules.sec")}
    </div>
  );
  switch (step.control) {
    case "wait":
      return sec(step.sec, (n) => onChange({ ...step, sec: n }));
    case "after":
      return (
        <>
          <div className="rl-f rl-dflt">{t("rules.notLonger")}</div>
          {sec(step.sec, (n) => onChange({ ...step, sec: n }))}
        </>
      );
    case "waitEvent":
      return (
        <>
          <TriggerFields
            label={t("rules.waitedEvent")}
            trigger={step.event}
            words={ctx.words}
            fromEvent={ctx.content.start === "event"}
            onChange={(event) => onChange({ ...step, event })}
          />
          {sec(step.sec, (n) => onChange({ ...step, sec: n }))}
        </>
      );
    case "ask":
      return (
        <>
          <TemplateField
            label={t("rules.ask.text")}
            value={step.text}
            example={ctx.example}
            checks={ctx.checks}
            onChange={(text) => onChange({ ...step, text })}
          />
          <RoleSelect
            label={t("rules.role")}
            value={step.roleId}
            onChange={(roleId) => onChange({ ...step, roleId })}
          />
          {sec(step.sec, (n) => onChange({ ...step, sec: n }))}
          <div className="rl-f rl-dflt">
            {t("rules.ask.else")}{" "}
            <select
              aria-label={t("rules.ask.default")}
              value={step.default}
              onChange={(e) => onChange({ ...step, default: e.target.value === "yes" ? "yes" : "no" })}
            >
              <option value="yes">{t("rules.ask.yes")}</option>
              <option value="no">{t("rules.ask.no")}</option>
            </select>
          </div>
        </>
      );
    case "escalate":
      return <EscalateFields step={step} onChange={onChange} />;
    case "check":
      return <CheckFields step={step} onChange={onChange} {...ctx} />;
    case "abort":
      return null;
  }
}
