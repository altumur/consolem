import { useT } from "../../../core/i18n/I18n";
import { Field } from "../../../form/Field";
import type { RuleWords } from "../words";
import type { Entry } from "../../../form/schema";
import { useNamed } from "../words";
import { ScheduleSelect } from "../schedule/ScheduleSelect";
import { EndEvents } from "./EndEvents";

interface GridProps {
  fields: readonly Entry[];
  required: readonly string[];
  values: Readonly<Record<string, unknown>>;
  words: RuleWords;
  onChange: (values: Record<string, unknown>) => void;
}
/** Параметры команды, которую консоль не знает: форма по её описанию. */
export function ParamGrid({ fields, required, values, words, onChange }: GridProps) {
  const named = useNamed();
  const t = useT();
  if (!fields.length) return null;
  const set = (name: string, value: unknown) =>
    onChange(
      Object.fromEntries(Object.entries({ ...values, [name]: value }).filter(([, v]) => v !== undefined && v !== null)),
    );
  return (
    <div className="rl-f rl-params">
      <div className="g">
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
            return <EndEvents key={name} value={values[name]} words={words} until onChange={(v) => set(name, v)} />;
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
    </div>
  );
}
const text = (v: unknown) => (typeof v === "string" ? v : "");
