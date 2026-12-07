import type { ProblemError } from "../core/api/gen/contract.schemas";
import { pointerPath } from "../core/draft/draft";
import { useFieldError } from "./errorText";
import { Field } from "./Field";
import { entries, isReadOnly, type FieldSchema } from "./schema";

interface Props {
  schema: FieldSchema;
  values: Record<string, unknown>;
  errors: readonly ProblemError[];
  domainId: string | null;
  onChange: (values: Record<string, unknown>) => void;
}
/** Поля вне черновика: новый объект, параметры команды. */
export function ParamsForm({ schema, values, errors, domainId, onChange }: Props) {
  const errorText = useFieldError();
  return entries(schema)
    .filter(([, p]) => !p.readOnly && !p["x-future"])
    .map(([name, p]) => {
      const error = errors.find((e) => pointerPath(e.field ?? "").includes(name));
      return (
        <Field
          key={name}
          name={name}
          schema={p}
          value={values[name]}
          readOnly={isReadOnly(p, true)}
          required={schema.required?.includes(name) ?? false}
          error={error && errorText(error)}
          self={{ uid: "", domainId }}
          onChange={(v) => {
            const next = Object.entries({ ...values, [name]: v }).filter(([, x]) => x !== undefined);
            onChange(Object.fromEntries(next));
          }}
        />
      );
    });
}
