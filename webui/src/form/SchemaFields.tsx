import type { ProblemError, Unit } from "../core/api/gen/contract.schemas";
import { shown, type Path } from "../core/draft/draft";
import { covers, editUnit, useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useFieldError } from "./errorText";
import { Field } from "./Field";
import { entries, isReadOnly, widgetOf, type Entry, type FieldSchema } from "./schema";

const NO_ERRORS: readonly ProblemError[] = [];
interface Props {
  unit: Unit;
  schema: FieldSchema;
  fields: Entry[];
  /** Правки нет совсем: нет права или описания вида */
  locked: boolean;
}

/** Поля объекта: значение — с сервера, правка — в черновик. */
export function SchemaFields({ unit, schema, fields, locked }: Props) {
  return fields.map(([name, p]) => (
    <UnitField key={name} unit={unit} parent={schema} path={["properties", name]} schema={p} locked={locked} />
  ));
}

export function UnitField({
  unit,
  parent,
  path,
  schema,
  locked,
  label,
}: {
  label?: string | undefined;
  unit: Unit;
  parent: FieldSchema;
  path: Path;
  schema: FieldSchema;
  locked: boolean;
}) {
  const t = useT();
  const text = useText();
  const errorText = useFieldError();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const errors = useDrafts((s) => s.errors[unit.uid]) ?? NO_ERRORS;
  const name = path.at(-1) ?? "";
  const top = path[0] === "name" ? "name" : (path[1] ?? "");
  // Объект без виджета: его поля — в общей сетке
  if (widgetOf(schema) === "group")
    return entries(schema).map(([key, p]) => (
      <UnitField
        key={key}
        unit={unit}
        parent={schema}
        path={[...path, key]}
        schema={p}
        locked={locked || schema.readOnly === true}
      />
    ));
  const error = errors.find((e) => covers(e, path));
  const origin = unit.inherited?.[top];
  const bound = schema["x-bound-to"];
  const value = shown(unit, draft, path);
  // Число и текст без значения остаются пустыми: умолчание вернулось бы в поле, которое стирают
  const byDefault = path.length > 2 || typeof schema.default === "boolean" || schema.enum !== undefined;
  return (
    <Field
      name={name}
      label={label}
      schema={schema}
      value={value === undefined && byDefault ? schema.default : value}
      readOnly={locked || isReadOnly(schema) || (unit.writable !== undefined && !unit.writable.includes(top))}
      required={parent.required?.includes(name) ?? false}
      error={error && errorText(error)}
      secretSet={unit.secrets?.[name] === true}
      inherited={origin && t(`field.inherited.${origin.from}`)}
      resets={bound === undefined ? undefined : text(parent.properties?.[bound]?.["x-label"]) || bound}
      self={{ uid: unit.uid, domainId: unit.domainId ?? null }}
      onChange={(next) => {
        editUnit(unit, path, next);
      }}
    />
  );
}
