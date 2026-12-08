import type { RuleTrigger } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { asFields, entries } from "../../../form/schema";
import { eventOf, newTrigger } from "../catalog";
import { isEmptyTarget, withMatch } from "../model";
import type { RuleWords } from "../words";
import { EntryField } from "./EntryField";
import { GroupedSelect } from "./GroupedSelect";
import { MatchJson } from "./MatchJson";
import { hasOptions, MatchSelect } from "./MatchSelect";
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
  const simple = fields.filter(([name, p]) => hasOptions(trigger.event, name, p));
  const list = fields.some(([name]) => name === "entryId") ? trigger.match["listId"] : undefined;
  const set = (name: string, value: unknown) => onChange({ ...trigger, match: withMatch(trigger.match, name, value) });
  // Область подходит любому событию, отдельное устройство — только своему
  const keeps = (kinds: readonly string[]) =>
    !isEmptyTarget(trigger.target) &&
    trigger.target?.include.every((i) => i.area !== undefined || kinds.includes(words.units.get(i.uid)?.kind ?? ""));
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
            if (o) onChange({ ...newTrigger(o), target: keeps(o.kinds) ? trigger.target : null });
          }}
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
      {simple
        .filter(([name]) => !(name === "listId" && trigger.match["presence"] === "none"))
        .map(([name, p]) => (
          <MatchSelect key={name} name={name} schema={p} trigger={trigger} onChange={(v) => set(name, v)} />
        ))}
      {typeof list === "string" && can("listUnitEntries") && (
        <EntryField key={list} list={list} value={trigger.match["entryId"]} onChange={(v) => set("entryId", v)} />
      )}
      <MatchJson
        key={trigger.event}
        label={t("rules.matchJson")}
        match={trigger.match}
        hidden={[...simple.map(([name]) => name), ...(can("listUnitEntries") ? ["entryId"] : [])]}
        onChange={(match) => onChange({ ...trigger, match })}
      />
    </>
  );
}
