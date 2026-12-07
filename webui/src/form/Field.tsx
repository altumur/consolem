import { useId, useState, type ReactNode } from "react";
import { useIntl } from "react-intl";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { Suggest } from "../ui/Suggest";
import { RefField } from "./RefField";
import { isNullable, typeOf, widgetOf, type FieldSchema } from "./schema";
import { unitLabel, useValueText } from "./useValueText";

export interface FieldProps {
  name: string;
  schema: FieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  required?: boolean;
  error?: string | undefined;
  /** Секрет на сервере задан */
  secretSet?: boolean;
  /** Откуда унаследовано */
  inherited?: string | undefined;
  /** Подпись поля, которое сбросит смена этого */
  resets?: string | undefined;
  /** Подпись вместо подписи схемы */
  label?: string | undefined;
  self?: { uid: string; domainId: string | null } | null;
}

/** Поле формы по схеме. */
export function Field(props: FieldProps) {
  const { name, schema, value, onChange, readOnly = false, required = false, error, secretSet = false } = props;
  const t = useT();
  const text = useText();
  const intl = useIntl();
  const valueText = useValueText();
  const id = useId();
  const label = props.label ?? (text(schema["x-label"]) || name);
  const bad = error !== undefined;
  const cls = bad ? "bad sf-bad" : undefined;
  const notes = <Notes {...props} />;
  const caption = (
    <label htmlFor={id}>
      {label}
      {required && " *"}
      {schema["x-ui-unit"] && <span className="sub"> {unitLabel(intl.messages, schema["x-ui-unit"])}</span>}
    </label>
  );
  const box = (control: ReactNode, wide = false) => (
    <div className={wide ? "sf-wide" : undefined}>
      {caption}
      {control}
      {notes}
    </div>
  );
  if (readOnly) {
    const shown = valueText(schema, value, secretSet);
    return box(
      shown.length > 60 ? (
        <textarea id={id} rows={2} readOnly disabled value={shown} />
      ) : (
        <input id={id} type="text" readOnly disabled value={shown} />
      ),
    );
  }
  const string = typeof value === "string" || typeof value === "number" ? String(value) : "";
  const enumLabel = (of: FieldSchema, v: string | number) => text(of["x-enum-labels"]?.[String(v)]) || String(v);
  const common = { id, className: cls, "aria-invalid": bad || undefined };

  switch (widgetOf(schema)) {
    case "switch":
      return (
        <div className="ln ln-sw">
          <div id={id}>
            {label}
            {notes}
          </div>
          <Switch
            on={value === true}
            labelId={id}
            onChange={() => {
              onChange(value !== true);
            }}
          />
        </div>
      );
    case "select":
      return box(
        <select
          {...common}
          value={string}
          onChange={(e) => {
            const picked = schema.enum?.find((x) => String(x) === e.target.value);
            onChange(picked ?? (isNullable(schema) ? null : undefined));
          }}
        >
          {(isNullable(schema) || value === null || value === undefined) && <option value="">—</option>}
          {string !== "" && !schema.enum?.some((x) => String(x) === string) && <option value={string}>{string}</option>}
          {schema.enum?.map((x) => (
            <option key={x} value={x}>
              {enumLabel(schema, x)}
            </option>
          ))}
        </select>,
      );
    case "multiselect": {
      const items = schema.items ?? {};
      const on: unknown[] = Array.isArray(value) ? value : [];
      return box(
        <div className={bad ? "sf-multi bad sf-bad" : "sf-multi"} id={id}>
          {items.enum?.map((x) => (
            <label className="chk" key={x}>
              <input
                type="checkbox"
                checked={on.includes(x)}
                onChange={() => {
                  onChange(on.includes(x) ? on.filter((v) => v !== x) : [...on, x]);
                }}
              />{" "}
              {enumLabel(items, x)}
            </label>
          ))}
        </div>,
      );
    }
    case "ref":
    case "refs": {
      const multiple = widgetOf(schema) === "refs";
      const list = (Array.isArray(value) ? value : value ? [value] : []).map(String);
      return box(
        <RefField
          schema={schema}
          id={id}
          value={list}
          multiple={multiple}
          bad={bad}
          self={props.self ?? null}
          onChange={(next) => {
            onChange(multiple ? next : (next[0] ?? null));
          }}
        />,
      );
    }
    case "textarea":
      return box(
        <textarea
          {...common}
          rows={3}
          maxLength={schema.maxLength}
          value={string}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />,
        true,
      );
    case "password":
      return box(
        <input
          {...common}
          type="password"
          autoComplete="new-password"
          value={string}
          placeholder={secretSet ? t("field.secretPlaceholder") : undefined}
          onChange={(e) => {
            onChange(e.target.value || undefined);
          }}
        />,
      );
    case "number":
      return box(
        <input
          {...common}
          type="number"
          step={typeOf(schema) === "integer" ? 1 : "any"}
          min={schema.minimum}
          max={schema.maximum}
          value={string}
          onChange={(e) => {
            onChange(e.target.value === "" ? (isNullable(schema) ? null : undefined) : Number(e.target.value));
          }}
        />,
      );
    case "json":
      return box(<JsonInput id={id} bad={bad} value={value} onChange={onChange} />);
    default:
      if (schema.examples && schema.examples.length > 1)
        return box(
          <Suggest
            {...common}
            value={string}
            options={schema.examples.map(String)}
            onChange={(next) => {
              onChange(next === "" && isNullable(schema) ? null : next);
            }}
          />,
        );
      return box(
        <input
          {...common}
          type="text"
          placeholder={schema.examples?.map(String)[0]}
          maxLength={schema.maxLength}
          value={string}
          onChange={(e) => {
            onChange(e.target.value === "" && isNullable(schema) ? null : e.target.value);
          }}
        />,
      );
  }
}

function Notes({ schema, error, inherited, resets }: FieldProps) {
  const t = useT();
  const notes = [
    error !== undefined && (
      <span key="error" className="bk-bad">
        {error}
      </span>
    ),
    inherited !== undefined && <span key="inherited">{inherited}</span>,
    resets !== undefined && <span key="resets">{t("field.resets", { name: resets })}</span>,
    schema["x-ui-advanced"] && <span key="advanced">{t("field.advanced")}</span>,
  ].filter(Boolean);
  if (!notes.length) return null;
  return <small className="sub">{notes.flatMap((n, i) => (i ? [" · ", n] : [n]))}</small>;
}

interface SwitchProps {
  on: boolean;
  labelId: string;
  /** Виден, но не меняется */
  disabled?: boolean;
  title?: string | undefined;
  onChange: () => void;
}
export function Switch({ on, labelId, disabled = false, title, onChange }: SwitchProps) {
  return (
    <div
      className={["sw", on && "on", disabled && "cs-sw-ro"].filter(Boolean).join(" ")}
      title={title}
      aria-disabled={disabled || undefined}
      role="switch"
      tabIndex={0}
      aria-checked={on}
      aria-labelledby={labelId}
      onClick={disabled ? undefined : onChange}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        onChange();
      }}
    />
  );
}

/** Геометрия и массивы чисел — текстом JSON. Пока не разобрать, правки нет. */
function JsonInput({
  id,
  bad,
  value,
  onChange,
}: { id: string; bad: boolean } & Pick<FieldProps, "value" | "onChange">) {
  const t = useT();
  const outside = value === undefined || value === null ? "" : JSON.stringify(value);
  const [typed, setTyped] = useState<string | null>(null);
  const broken = typed !== null;
  return (
    <>
      <input
        id={id}
        type="text"
        className={bad || broken ? "bad sf-bad" : undefined}
        value={typed ?? outside}
        onChange={(e) => {
          const s = e.target.value;
          try {
            const next: unknown = s.trim() === "" ? undefined : JSON.parse(s);
            setTyped(null);
            onChange(next);
          } catch {
            setTyped(s);
          }
        }}
      />
      {broken && <small className="sub bk-bad">{t("field.json")}</small>}
    </>
  );
}
