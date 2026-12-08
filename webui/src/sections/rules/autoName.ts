import type { RuleContent } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useWord } from "../../core/i18n/useWord";
import { systemKey } from "./catalog";
import { allSteps, isControl, isEmptyTarget, isUnitStep, type SystemStep, type UnitStep } from "./model";
import type { RuleWords } from "./words";

const LONG = 45;
/** Имя нового правила по тому, что в нём выбрано: «Дверь: вход → реле». */
export function useAutoName(words: RuleWords) {
  const t = useT();
  const word = useWord();
  return (c: RuleContent): string => {
    const acts = allSteps(c.steps).filter((s): s is UnitStep | SystemStep => !isControl(s));
    const trigger = c.start === "event" ? c.triggers[0] : undefined;
    const [act] = acts;
    const unit = act && isUnitStep(act) && !isEmptyTarget(act.target) ? act : undefined;
    const actOn = unit ? words.target(unit.target, words.actionKinds(unit.action)) : "";
    const event = trigger && !isEmptyTarget(trigger.target) ? trigger : undefined;
    const eventOn = event ? words.target(event.target, words.eventKinds(event)) : "";
    if (c.start === "event" ? !event : !actOn && !(act && !isUnitStep(act))) return t("rules.newName");
    const input = event?.match["value"];
    const what =
      event &&
      (event.event === "io.input" && typeof input === "string"
        ? words.event(event).split(" · ").at(-1)
        : word(`rules.auto.${event.event}`, words.event({ event: event.event, match: {} })));
    const head = event ? `${eventOn}: ${what}` : t(`rules.start.${c.start}`);
    const key = act && (isUnitStep(act) ? act.action : systemKey(act));
    const did = act && key ? word(`rules.auto.${key}`, words.actionHead(act)) : "";
    const tail = key === "output" ? actOn || did : actOn && actOn !== eventOn ? `${did} ${actOn}` : did;
    const more = Math.max(0, c.triggers.length - 1) + Math.max(0, acts.length - 1);
    const end = more ? ` +${more}` : "";
    const name = `${head} → ${tail}`;
    return (name.length + end.length > LONG ? `${name.slice(0, LONG - 1 - end.length)}…` : name) + end;
  };
}
