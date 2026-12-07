import type { ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { same, shown, valueAt, type Path } from "../core/draft/draft";
import { useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useNames } from "./RefField";
import { refOf, typeOf, type Entry, type FieldSchema } from "./schema";
import { UnitField } from "./SchemaFields";
import { NameField } from "./SchemaCard";
import { useValueText } from "./useValueText";

export interface Row {
  id: string;
  label: string;
  value: ReactNode;
  changed?: boolean;
}

/** Значения текстом: подпись и значение. */
export function FieldList({ rows }: { rows: Row[] }) {
  const t = useT();
  return (
    <dl className="cs-dl">
      {rows.map(({ id, label, value, changed }) => (
        <div key={id}>
          <dt>{label}</dt>
          <dd>
            {value === "" || value === null || value === undefined || value === false ? (
              <span className="cs-empty">—</span>
            ) : (
              value
            )}
            {changed && <span className="cs-chg">{t("sections.changed")}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Строка значения поля объекта: черновик поверх сервера. */
export function useFieldRow(unit: Unit): (path: Path, schema: FieldSchema, label?: string) => Row {
  const t = useT();
  const text = useText();
  const valueText = useValueText();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  return (path, schema, label) => {
    const name = path.at(-1) ?? "";
    const value = shown(unit, draft, path);
    const changed = !same(value, valueAt(unit, path));
    const shownText =
      schema.writeOnly && !value && unit.secrets?.[name] !== true
        ? ""
        : valueText(schema, value ?? schema.default, true);
    const refs = refOf(schema)
      ? Array.isArray(value)
        ? value.map(String)
        : typeof value === "string"
          ? [value]
          : []
      : null;
    return {
      id: path.join("/"),
      label: label ?? (text(schema["x-label"]) || name),
      value: refs ? (
        <Names uids={refs} />
      ) : typeOf(schema) === "boolean" ? (
        t((value ?? schema.default) === true ? "common.on" : "common.off")
      ) : shownText === "—" ? (
        ""
      ) : (
        shownText
      ),
      changed,
    };
  };
}

function Names({ uids }: { uids: string[] }) {
  const names = useNames(uids);
  if (!uids.length) return <span className="cs-empty">—</span>;
  return uids.map((uid) => names.get(uid) ?? uid).join(", ");
}

/** Поля раздела: текстом или полями правки. Имя объекта — поле «name». */
export function FieldsBody({
  unit,
  schema,
  fields,
  editing,
  locked = false,
  labels,
}: {
  unit: Unit;
  schema: FieldSchema;
  fields: Entry[];
  editing: boolean;
  locked?: boolean;
  /** Подписи вместо подписей схемы */
  labels?: Readonly<Record<string, string>> | undefined;
}) {
  const t = useT();
  const row = useFieldRow(unit);
  if (!editing)
    return (
      <FieldList
        rows={fields.map(([name, p]) =>
          name === NAME ? row([NAME], p, t("card.name")) : row(["properties", name], p, labels?.[name]),
        )}
      />
    );
  return (
    <div className="g g-form">
      {fields.map(([name, p]) =>
        name === NAME ? (
          <NameField key={name} unit={unit} />
        ) : (
          <UnitField
            key={name}
            unit={unit}
            parent={schema}
            path={["properties", name]}
            schema={p}
            locked={locked}
            label={labels?.[name]}
          />
        ),
      )}
    </div>
  );
}
const NAME = "name";

/** Поля схемы по именам, в этом порядке; чего в схеме нет или что скрыто — пропущено. */
export function pick(schema: FieldSchema, names: readonly string[]): Entry[] {
  return names.flatMap((name): Entry[] => {
    if (name === NAME) return [[NAME, { type: "string" }]];
    const p = schema.properties?.[name];
    return p && !p["x-hidden"] ? [[name, p]] : [];
  });
}
export const pathsOf = (fields: Entry[]): Path[] =>
  fields.map(([name]) => (name === NAME ? [NAME] : ["properties", name]));
