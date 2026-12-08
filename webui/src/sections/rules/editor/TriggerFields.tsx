import type { RuleTrigger } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { containsOf } from "../../../form/rules/contains";
import { eventOf, isPlainEvent, newTrigger } from "../catalog";
import { eventFields, isNumber, putField, type EventField } from "../eventFields";
import { isEmptyTarget } from "../model";
import type { RuleWords } from "../words";
import { EntryField } from "./EntryField";
import { NumberField, TextField } from "./EventField";
import { EventSelect } from "./EventSelect";
import { MatchJson } from "./MatchJson";
import { hasOptions, MatchSelect } from "./MatchSelect";
import { ScheduleField } from "./ScheduleField";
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
  const { can } = useSystem();
  const { match } = trigger;
  const option = eventOf(words.events, trigger);
  const isEntry = (name: string) => name === "entryId" && can("listUnitEntries");
  const fields = eventFields(option, match).filter(
    ({ name, schema }) =>
      // У фразы «содержит» своего поля нет: её показывает JSON
      containsOf(match[name]) === null && (!isPlainEvent(trigger.event) || hasOptions(trigger.event, name, schema)),
  );
  const list = match["listId"];
  const set = (name: string, value: unknown) => onChange({ ...trigger, match: putField(option, match, name, value) });
  // Область подходит любому событию, отдельное устройство — только своему
  const keeps = (kinds: readonly string[]) =>
    !isEmptyTarget(trigger.target) &&
    trigger.target?.include.every((i) => i.area !== undefined || kinds.includes(words.units.get(i.uid)?.kind ?? ""));
  const fieldView = (field: EventField) => {
    const { name, type } = field;
    const props = { field, match, words, onChange: (v: unknown) => set(name, v) };
    if (isEntry(name))
      return (
        typeof list === "string" && (
          <EntryField key={list} list={list} value={match[name]} onChange={(v) => set(name, v)} />
        )
      );
    if (name === "listId" && match["presence"] === "none") return null;
    if (isNumber(type)) return <NumberField key={name} {...props} />;
    if (type === "text") return <TextField key={name} {...props} />;
    if (type === "sched") return <ScheduleField key={name} {...props} />;
    return <MatchSelect key={name} field={field} trigger={trigger} words={words} onChange={props.onChange} />;
  };
  return (
    <>
      <div className="rl-f">
        <EventSelect
          label={label}
          value={option?.key ?? ""}
          unknown={trigger.event}
          words={words}
          onPick={(o) => onChange({ ...newTrigger(o), target: keeps(o.kinds) ? trigger.target : null })}
        />
      </div>
      <TargetButton
        target={trigger.target}
        kinds={trigger.kinds ?? words.eventKinds(trigger)}
        words={words}
        use="when"
        fromEvent={fromEvent}
        onChange={(target) => onChange({ ...trigger, target })}
      />
      {fields.map(fieldView)}
      <MatchJson
        key={trigger.event}
        label={t("rules.matchJson")}
        match={match}
        hidden={fields.map((f) => f.name)}
        onChange={(next) => onChange({ ...trigger, match: next })}
      />
    </>
  );
}
