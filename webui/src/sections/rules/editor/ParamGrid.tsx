import { useT } from "../../../core/i18n/I18n";
import { Field } from "../../../form/Field";
import type { Entry } from "../../../form/schema";
import { useNamed } from "../words";
import { ScheduleSelect } from "../schedule/ScheduleSelect";
import { EndEvents } from "./EndEvents";
import { TemplateField } from "./TemplateField";

interface GridProps {
  fields: readonly Entry[];
  required: readonly string[];
  values: Readonly<Record<string, unknown>>;
  onChange: (values: Record<string, unknown>) => void;
}
/** Параметры шага: подпись над полем, под строкой шага. */
export function ParamGrid({ fields, required, values, onChange }: GridProps) {
  const named = useNamed();
  const t = useT();
  if (!fields.length) return null;
  const set = (name: string, value: unknown) =>
    onChange(
      Object.fromEntries(Object.entries({ ...values, [name]: value }).filter(([, v]) => v !== undefined && v !== null)),
    );
  return (
    <div className="g rl-params" style={{ flex: "1 1 100%", order: 1 }}>
      {fields.map(([name, raw]) => {
        const schema = named(name, raw);
        const need = required.includes(name);
        if (name === "scheduleId")
          return (
            <div key={name}>
              <label>{t("rules.cond.time")}</label>
              <ScheduleSelect
                label={t("rules.cond.time")}
                value={text(values[name])}
                ruleId={null}
                onChange={(v) => set(name, v)}
              />
            </div>
          );
        if (name === "endEvents")
          return <EndEvents key={name} schema={schema} value={values[name]} onChange={(v) => set(name, v)} />;
        if ("x-template" in raw)
          return (
            <TemplateField
              key={name}
              schema={schema}
              required={need}
              value={text(values[name])}
              onChange={(v) => set(name, v || undefined)}
            />
          );
        return (
          <Field
            key={name}
            name={name}
            schema={schema}
            value={values[name]}
            required={need}
            readOnly={schema.readOnly ?? false}
            onChange={(v) => set(name, v)}
          />
        );
      })}
    </div>
  );
}
const text = (v: unknown) => (typeof v === "string" ? v : "");
