import { useQuery } from "@tanstack/react-query";
import type { RuleStep } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { asFields, type Entry, type FieldSchema } from "../../../form/schema";
import { actionFields, systemKey } from "../catalog";
import { isControl, isUnitStep, type SystemStep, type UnitStep } from "../model";
import { useLists } from "../queries";
import { ControlFields } from "./ControlFields";
import { RoleSelect } from "./RoleSelect";
import type { StepContext } from "./context";
import { ParamGrid } from "./ParamGrid";
import { TargetButton } from "./TargetButton";

type Props = StepContext & { step: RuleStep; onChange: (step: RuleStep) => void };

/** Поля шага. */
export function StepFields({ step, onChange, ...ctx }: Props) {
  if (isControl(step)) return <ControlFields step={step} onChange={onChange} {...ctx} />;
  if (isUnitStep(step)) return <UnitFields step={step} onChange={onChange} {...ctx} />;
  return <SystemFields step={step} onChange={onChange} {...ctx} />;
}

function UnitFields({
  step,
  onChange,
  content,
  words,
}: StepContext & { step: UnitStep; onChange: (s: UnitStep) => void }) {
  const { kinds } = useSystem();
  const option = words.actions.find((a) => a.id === step.action);
  const { fields, required } = actionFields(kinds, step.action, words.targetKind(step.target), step.params);
  return (
    <>
      <div className="rl-f">
        <TargetButton
          target={step.target}
          kinds={option?.kinds ?? null}
          words={words}
          fromEvent={content.start === "event"}
          onChange={(target) => onChange({ ...step, target })}
        />
      </div>
      <ParamGrid
        fields={fields}
        required={required}
        values={step.params}
        onChange={(params) => onChange({ ...step, params })}
      />
    </>
  );
}

// Поля действий системы, которым справочник не дал схемы: ссылки — списком, длинный текст — с подстановками
const SYSTEM_SCHEMA: Record<string, FieldSchema & { "x-template"?: boolean }> = {
  subject: { type: "string", "x-template": true },
  body: { type: "string", "x-template": true },
  text: { type: "string", "x-template": true },
  url: { type: "string", "x-template": true },
  notifier: { type: "string", "x-ref": { kinds: ["email"] } },
  exportAgent: { type: "string", "x-ref": { kinds: ["export"] } },
  attachCameraId: { type: "string", "x-ref": { implements: ["vms.camera/1"] } },
  attachArchive: { type: "string", "x-ref": { implements: ["vms.archive/1"] } },
};
const SERVICE = new Set(["source", "action"]);

function SystemFields({ step, onChange, selfId }: StepContext & { step: SystemStep; onChange: (s: RuleStep) => void }) {
  const t = useT();
  const { rules } = useLists();
  const declared = useQuery(referenceQuery).data?.ruleActions.find((a) => systemKey(a) === systemKey(step));
  const values = Object.fromEntries(Object.entries(step).filter(([name]) => !SERVICE.has(name)));
  const set = (next: Record<string, unknown>) => onChange({ source: step.source, action: step.action, ...next });
  const fields = (declared?.fields ?? []).filter((f) => f.id !== "roleId" && f.id !== "ruleId");
  const has = (id: string) => declared?.fields.some((f) => f.id === id);
  return (
    <>
      {has("ruleId") && (
        <div className="rl-f">
          <select
            aria-label={t("rules.do.rule.runrule")}
            value={step.ruleId ?? ""}
            className={step.ruleId ? undefined : "bad"}
            onChange={(e) => set({ ...values, ruleId: e.target.value })}
          >
            <option value="" disabled>
              {t("rules.pickRule")}
            </option>
            {rules
              .filter((r) => r.id === step.ruleId || (r.allowChain && r.id !== selfId))
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </select>
        </div>
      )}
      {has("roleId") && (
        <RoleSelect
          label={t("rules.role")}
          value={step.roleId ?? null}
          onChange={(roleId) => set({ ...values, roleId: roleId ?? undefined })}
        />
      )}
      <ParamGrid
        fields={fields.map((f): Entry => [
          f.id,
          f.schema ? asFields(f.schema) : (SYSTEM_SCHEMA[f.id] ?? { type: "string" }),
        ])}
        required={fields.filter((f) => !f.optional).map((f) => f.id)}
        values={values}
        onChange={set}
      />
    </>
  );
}
