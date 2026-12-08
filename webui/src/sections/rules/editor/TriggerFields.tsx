import { useState } from "react";
import type { RuleTrigger } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { asFields, entries, type FieldSchema } from "../../../form/schema";
import { useUnitsOf } from "../useUnitsOf";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { withMatch } from "../model";
import { EntryField } from "./EntryField";
import { eventOf, newTrigger } from "../catalog";
import { useNamed, type RuleWords } from "../words";
import { toast } from "../../../ui/toasts";
import { GroupedSelect } from "./GroupedSelect";
import { TargetButton } from "./TargetButton";

interface Props {
  label: string;
  trigger: RuleTrigger;
  words: RuleWords;
  /** Событие, которого ждёт шаг: у него бывает устройство события правила */
  fromEvent?: boolean;
  onChange: (trigger: RuleTrigger) => void;
}
/** Событие: вид, объект, уточнения. */
export function TriggerFields({ label, trigger, words, fromEvent = false, onChange }: Props) {
  const t = useT();
  const text = useText();
  const { can } = useSystem();
  const option = eventOf(words.events, trigger);
  const fields = option ? entries(asFields(option.event.params)) : [];
  const simple = fields.filter(([, p]) => p.enum || p.type === "boolean" || p["x-ref"]);
  const list = fields.some(([name]) => name === "entryId") ? trigger.match["listId"] : undefined;
  const set = (name: string, value: unknown) => onChange({ ...trigger, match: withMatch(trigger.match, name, value) });
  return (
    <>
      <div className="rl-f">
        <GroupedSelect
          label={label}
          value={option?.key ?? ""}
          unknown={trigger.event}
          options={words.events.map((o) => ({ id: o.key, label: text(o.event.label), group: text(o.group) }))}
          onChange={(key) => {
            const o = words.events.find((x) => x.key === key);
            // Объект остаётся, если у него есть и новое событие
            if (o) {
              const kind = words.targetKind(trigger.target);
              const keep = kind !== undefined && o.kinds.includes(kind);
              onChange({ ...newTrigger(o), target: keep ? trigger.target : null });
            }
          }}
        />
      </div>
      <div className="rl-f">
        <TargetButton
          target={trigger.target}
          kinds={trigger.kinds ?? option?.kinds ?? null}
          words={words}
          fromEvent={fromEvent}
          onChange={(target) => onChange({ ...trigger, target })}
        />
      </div>
      {simple
        .filter(([name]) => !(name === "listId" && trigger.match["presence"] === "none"))
        .map(([name, p]) => (
          <MatchSelect key={name} name={name} schema={p} trigger={trigger} onChange={(v) => set(name, v)} />
        ))}
      {typeof list === "string" && can("listUnitEntries") && (
        <EntryField key={list} list={list} value={trigger.match["entryId"]} onChange={(v) => set("entryId", v)} />
      )}
      {fields.length > 0 && (
        <MatchJson
          key={trigger.event}
          label={t("rules.matchJson")}
          match={trigger.match}
          hidden={[...simple.map(([name]) => name), ...(can("listUnitEntries") ? ["entryId"] : [])]}
          onChange={(match) => onChange({ ...trigger, match })}
        />
      )}
    </>
  );
}

interface MatchProps {
  name: string;
  schema: FieldSchema;
  trigger: RuleTrigger;
  onChange: (value: unknown) => void;
}
function MatchSelect({ name, schema, trigger, onChange }: MatchProps) {
  const t = useT();
  const text = useText();
  const named = useNamed()(name, schema);
  // Под объектом события ищем детекторы; список лиц или номеров лежит в другом месте
  const parent =
    schema["x-ref"]?.implements && trigger.target?.include.length === 1 ? trigger.target.include[0]?.uid : undefined;
  const { units } = useUnitsOf(schema["x-ref"] ? { ...schema["x-ref"], parent } : null);
  const label = text(named["x-label"]);
  const values: { id: string; value: unknown; label: string }[] = schema["x-ref"]
    ? units.map((u) => ({ id: u.uid, value: u.uid, label: u.name }))
    : schema.enum
      ? schema.enum.map((v) => ({ id: String(v), value: v, label: text(named["x-enum-labels"]?.[String(v)]) }))
      : [
          { id: "true", value: true, label: t("common.yes") },
          { id: "false", value: false, label: t("common.no") },
        ];
  const now = trigger.match[name];
  const id = typeof now === "string" || typeof now === "number" || typeof now === "boolean" ? String(now) : "";
  return (
    <div className="rl-f">
      <select
        aria-label={label}
        value={id}
        onChange={(e) => onChange(values.find((v) => v.id === e.target.value)?.value)}
      >
        <option value="">{t("rules.matchAny", { label })}</option>
        {id !== "" && !values.some((v) => v.id === id) && <option value={id}>{id}</option>}
        {values.map((v) => (
          <option key={v.id} value={v.id}>
            {v.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface JsonProps {
  label: string;
  match: RuleTrigger["match"];
  /** Поля, для которых есть свой список */
  hidden: readonly string[];
  onChange: (match: RuleTrigger["match"]) => void;
}
/** Остальные поля события — текстом JSON: {"pass": 3}. */
function MatchJson({ label, match, hidden, onChange }: JsonProps) {
  const own = Object.fromEntries(Object.entries(match).filter(([name]) => !hidden.includes(name)));
  const listed = Object.fromEntries(Object.entries(match).filter(([name]) => hidden.includes(name)));
  const [typed, setTyped] = useState<string | null>(null);
  const t = useT();
  const full = Object.keys(own).length > 0;
  return (
    <details className="rl-f rl-mx" open={full || undefined}>
      <summary>{label}</summary>
      <input
        type="text"
        aria-label={label}
        className={typed !== null ? "bad" : undefined}
        title={typed !== null ? t("field.json") : undefined}
        placeholder={'{"pass": 3}'}
        value={typed ?? (full ? JSON.stringify(own) : "")}
        onChange={(e) => {
          try {
            const next: unknown = e.target.value.trim() ? JSON.parse(e.target.value) : {};
            if (typeof next !== "object" || next === null || Array.isArray(next)) throw new Error("не объект");
            setTyped(null);
            onChange({ ...listed, ...next });
          } catch {
            setTyped(e.target.value);
          }
        }}
        onBlur={() => {
          if (typed === null) return;
          toast(t("rules.matchJson.bad", { example: `{"pass": 3}` }));
          setTyped(null);
        }}
      />
    </details>
  );
}
