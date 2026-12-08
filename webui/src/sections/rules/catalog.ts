import type {
  ActionDescriptor,
  EventDescriptor,
  Reference,
  RuleAction,
  RuleTrigger,
  Text,
  UnitKind,
} from "../../core/api/gen/contract.schemas";
import { asFields, entries, solve, type Entry } from "../../form/schema";
import type { ControlStep, UnitStep } from "./model";
import { FROM_EVENT } from "./model";

type Kinds = ReadonlyMap<string, UnitKind>;

/** Событие, которое запускает правило: одно на все виды, у которых оно есть под этим именем. */
export interface EventOption {
  key: string;
  event: EventDescriptor;
  kinds: string[];
  group: Text;
}
/** Команда объекта. У правила записан только её код: виды с одним кодом — один пункт, подписи рядом. */
export interface ActionOption {
  id: string;
  labels: Text[];
  kinds: string[];
  group: Text;
}

export function eventOptions(kinds: Kinds): EventOption[] {
  const found = new Map<string, EventOption>();
  for (const k of kinds.values())
    for (const event of k.events ?? []) {
      if (event.rule === false) continue;
      const key = `${event.id}|${event.label.key ?? event.label.text}`;
      const was = found.get(key);
      if (was) was.kinds.push(k.kind);
      else found.set(key, { key, event, kinds: [k.kind], group: k.label });
    }
  return [...found.values()];
}

export function eventOf(options: readonly EventOption[], t: Pick<RuleTrigger, "event" | "kinds">) {
  const same = options.filter((o) => o.event.id === t.event);
  return same.find((o) => t.kinds?.some((k) => o.kinds.includes(k))) ?? same[0];
}

export function actionOptions(kinds: Kinds): ActionOption[] {
  const found = new Map<string, ActionOption>();
  for (const k of kinds.values())
    for (const a of k.actions ?? []) {
      if (!a.ruleAction || a.direct) continue;
      const was = found.get(a.id);
      if (!was) found.set(a.id, { id: a.id, labels: [a.label], kinds: [k.kind], group: k.label });
      else {
        was.kinds.push(k.kind);
        if (!was.labels.some((l) => l.text === a.label.text)) was.labels.push(a.label);
      }
    }
  return [...found.values()];
}

const actionsOf = (kinds: Kinds, id: string, kind: string | undefined): ActionDescriptor[] =>
  [...kinds.values()]
    .filter((k) => kind === undefined || k.kind === kind)
    .flatMap((k) => k.actions?.filter((a) => a.id === id && a.ruleAction) ?? []);

/** Поля команды: у вида цели, а пока цель не одна — всех видов с этой командой. */
export function actionFields(
  kinds: Kinds,
  id: string,
  kind: string | undefined,
  values: Readonly<Record<string, unknown>>,
): { fields: Entry[]; required: string[] } {
  const own = actionsOf(kinds, id, kind);
  const all = own.length ? own : actionsOf(kinds, id, undefined);
  const fields = new Map<string, Entry>();
  const required = new Set<string>();
  for (const a of all) {
    const schema = solve(asFields(a.params), values);
    for (const e of entries(schema)) if (!fields.has(e[0])) fields.set(e[0], e);
    for (const name of schema.required ?? []) required.add(name);
  }
  return { fields: [...fields.values()], required: [...required] };
}

export type SystemAction = Reference["ruleActions"][number];
export const systemKey = (a: { source: string; action: string }) => `${a.source}.${a.action}`;

/** С чего начинают новое событие и новый шаг, пока не выбрали другое */
const FIRST = { event: "motion", action: "record" };
export const firstEvent = (options: readonly EventOption[]) =>
  options.find((o) => o.event.id === FIRST.event) ?? options[0];

export const newTrigger = (o: EventOption): RuleTrigger => ({
  source: "unit",
  kinds: o.kinds,
  event: o.event.id,
  target: null,
  match: {},
});
/** Команда нового шага: у правила по событию — над устройством события, если команда ему подходит. */
export function newUnitStep(o: ActionOption, triggers: readonly RuleTrigger[], kinds: Kinds): UnitStep {
  const fits = triggers.some((t) => t.kinds?.some((k) => o.kinds.includes(k)));
  const params = o.id === FIRST.action ? recordParams(triggers, kinds) : {};
  return { type: "unitAction", action: o.id, target: fits ? FROM_EVENT : null, params };
}
/** Пока идёт событие; событие без конца — десять минут. */
function recordParams(triggers: readonly RuleTrigger[], kinds: Kinds): Record<string, unknown> {
  const events = eventOptions(kinds);
  return triggers.some((t) => eventOf(events, t)?.event.ends)
    ? { duration: "event", afterSec: 0 }
    : { duration: "min", minutes: 10 };
}
export const firstStep = <T extends { id: string }>(options: readonly T[]) =>
  options.find((o) => o.id === `u:${FIRST.action}`) ?? options[0];
export function newSystemStep(a: SystemAction): RuleAction {
  return { source: a.source as "client" | "ntf" | "net" | "rule", action: a.action };
}

export function newControl(control: string, trigger: RuleTrigger, checks: Reference["ruleChecks"]): ControlStep | null {
  switch (control) {
    case "wait":
      return { control, sec: 10 };
    case "waitEvent":
      return { control, event: trigger, sec: 30, yes: [], no: [] };
    case "ask":
      return { control, text: "", roleId: null, sec: 60, default: "no", yes: [], no: [] };
    case "escalate":
      return { control, levels: [{ roleId: null, via: "client", waitMin: 5 }], stop: "ack" };
    case "check": {
      const first = checks[0];
      if (!first) return null;
      return { control, what: first.what, target: null, ...(first.depth && { depthSec: 3600 }), yes: [], no: [] };
    }
    case "after":
      return { control, sec: 60 };
    case "abort":
      return { control };
    default:
      return null;
  }
}

/** Виды, у которых есть нужные профили; профилей нет — любые. */
export function kindsWith(kinds: Kinds, profiles: readonly string[] | undefined): string[] | null {
  if (!profiles) return null;
  return [...kinds.values()].filter((k) => k.implements?.some((p) => profiles.includes(p))).map((k) => k.kind);
}
