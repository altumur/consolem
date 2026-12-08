import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useIntl, type PrimitiveType } from "react-intl";
import { listUnits } from "../../core/api/gen/contract";
import type {
  RuleCondition,
  RuleContent,
  RuleStep,
  RuleTarget,
  RuleTrigger,
  Schedule,
} from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { asFields, entries, type FieldSchema } from "../../form/schema";
import { useValueText } from "../../form/useValueText";
import { actionFields, actionOptions, eventOf, eventOptions, systemKey } from "./catalog";
import { allSteps, hasBranches, isControl, isEmptyTarget, isUnitStep, unitIds } from "./model";
import { useLists, useRoles } from "./queries";

/** Слово словаря по коду сервера; кода в словаре нет — запасное. */
export function useWord() {
  const intl = useIntl();
  return useCallback(
    (key: string, fallback: string, values?: Record<string, PrimitiveType>) =>
      key in intl.messages ? intl.formatMessage({ id: key }, values) : fallback,
    [intl],
  );
}
export type Word = ReturnType<typeof useWord>;

/** Подписи полю, которое сервер прислал без подписи. */
export function useNamed() {
  const word = useWord();
  return useCallback(
    (name: string, schema: FieldSchema): FieldSchema => {
      const labels = schema.enum?.map((v): [string, { text: string }] => [
        String(v),
        { text: word(`rules.value.${name}.${v}`, word(`rules.value.${v}`, String(v))) },
      ]);
      return {
        ...schema,
        "x-label": schema["x-label"] ?? { text: word(`rules.param.${name}`, name) },
        ...(labels && { "x-enum-labels": { ...Object.fromEntries(labels), ...schema["x-enum-labels"] } }),
      };
    },
    [word],
  );
}

/** Ошибка правила словами. */
export function useIssueText() {
  const t = useT();
  const word = useWord();
  // Причина unfit и unchecked приходит готовой фразой, refused — кодом
  return useCallback(
    (code: string) => word(`rules.issue.${code}`, /^[\w.]+$/.test(code) ? t("rules.issue.other", { code }) : code),
    [t, word],
  );
}

export interface UnitBrief {
  name: string;
  kind: string;
}
/** Имя и вид объектов, которые называют правила. */
export function useUnits(ids: readonly string[]): ReadonlyMap<string, UnitBrief> {
  const { limits } = useSystem();
  const { data } = useQuery({
    queryKey: ["names", "rules", ids],
    enabled: ids.length > 0,
    staleTime: 60_000,
    placeholderData: (was) => was,
    queryFn: async () => {
      const found = new Map<string, UnitBrief>();
      for (let i = 0; i < ids.length; i += limits.idsMax) {
        const { items } = await listUnits({ ids: ids.slice(i, i + limits.idsMax).join(",") });
        for (const { uid, name, kind } of items) found.set(uid, { name, kind });
      }
      return found;
    },
  });
  return data ?? NO_UNITS;
}
const NO_UNITS: ReadonlyMap<string, UnitBrief> = new Map();

/** Правило словами: события, условия, действия. */
export function useRuleWords(
  contents: readonly RuleContent[],
  newSchedules: readonly Pick<Schedule, "id" | "name">[] = [],
) {
  const t = useT();
  const text = useText();
  const word = useWord();
  const named = useNamed();
  const valueText = useValueText();
  const { kinds } = useSystem();
  const { rules, schedules } = useLists();
  const roles = useRoles();
  const units = useUnits(unitIds(contents));
  const events = useMemo(() => eventOptions(kinds), [kinds]);
  const actions = useMemo(() => actionOptions(kinds), [kinds]);

  const unit = (uid: string) => units.get(uid)?.name ?? uid;
  const role = (id: string | null | undefined) => roles.find((r) => r.id === id)?.name ?? id ?? "—";
  const rule = (id: string) => rules.find((r) => r.id === id)?.name ?? t("rules.goneRule");
  const schedule = (id: string | undefined) =>
    [...newSchedules, ...schedules].find((s) => s.id === id)?.name ?? t("rules.goneSchedule");
  const area = (code: string, uid: string) => word(`rules.area.${code}`, unit(uid), { name: unit(uid) });

  const target = (x: RuleTarget | null | undefined): string => {
    if (!x || isEmptyTarget(x)) return t("rules.target.none");
    const names = x.include.map((i) => (i.area ? area(i.area, i.uid) : unit(i.uid)));
    const list = [
      ...(x.fromEvent ? [t("rules.target.fromEvent")] : []),
      ...(names.length > 1 ? [t("rules.target.many", { n: names.length, names: names.join(", ") })] : names),
      ...x.gone.map((name) => t("rules.target.gone", { name })),
    ].join(", ");
    return x.exclude.length ? t("rules.target.except", { list, names: x.exclude.map(unit).join(", ") }) : list;
  };
  /** Вид единственного объекта цели: по нему известны поля команды */
  const targetKind = (x: RuleTarget | null): string | undefined => {
    const only = x?.include.length === 1 ? x.include[0] : undefined;
    return only && !only.area ? units.get(only.uid)?.kind : undefined;
  };
  const params = (fields: readonly (readonly [string, FieldSchema])[], values: Readonly<Record<string, unknown>>) =>
    fields.flatMap(([name, raw]) => {
      const v = values[name];
      if (v === undefined || v === null || v === "" || v === false) return [];
      const schema = named(name, raw);
      const label = text(schema["x-label"]);
      if (v === true) return [label];
      const shown = raw["x-ref"] && typeof v === "string" ? unit(v) : valueText(schema, v);
      return [schema.enum ? shown : `${label}: ${shown}`];
    });

  /** Событие без устройства */
  const event = (x: Pick<RuleTrigger, "event" | "kinds" | "match">): string => {
    const option = eventOf(events, x);
    if (!option) return x.event;
    const fields = entries(asFields(option.event.params));
    return [text(option.event.label), ...params(fields, x.match)].join(" · ");
  };
  const trigger = (x: RuleTrigger) => `${event(x)} · ${target(x.target)}`;

  const condition = (c: RuleCondition): string => {
    if (c.kind === "time") return t("rules.cond.timeText", { name: schedule(c.scheduleId) });
    // Условие режима устарело: в редакторе его нет, в старых запусках и версиях оно встречается
    if (c.kind === "mode") return t("rules.cond.mode");
    const key = `rules.cond.${c.kind}.${c.value === false ? "no" : "yes"}`;
    return `${word(key, c.kind)} · ${target(c.target)}`;
  };

  const actionLabel = (id: string) => {
    const option = actions.find((a) => a.id === id);
    return option ? option.labels.map(text).join(" / ") : t("rules.absent", { name: word(`rules.act.${id}`, id) });
  };
  /** Действия, которых в этой системе нет: правило с ними сервер не включит */
  const absent = (c: RuleContent): string[] =>
    allSteps(c.steps).flatMap((s) =>
      isUnitStep(s) && !actions.some((a) => a.id === s.action) ? [actionLabel(s.action)] : [],
    );
  const step = (s: RuleStep, deviceId?: string | null): string => {
    if (isControl(s)) return control(s);
    if (isUnitStep(s)) {
      const { fields } = actionFields(kinds, s.action, targetKind(s.target), s.params);
      const where = deviceId ? (units.get(deviceId)?.name ?? target(s.target)) : target(s.target);
      return [actionLabel(s.action), where, ...params(fields, s.params)].join(" · ");
    }
    const label = word(`rules.do.${systemKey(s)}`, systemKey(s));
    const what = s.ruleId ? rule(s.ruleId) : s.roleId ? role(s.roleId) : (s.to ?? s.chat ?? s.url);
    const more = s.subject ?? s.text;
    return [label, what, more && `«${more}»`].filter(Boolean).join(" · ");
  };
  const control = (s: Extract<RuleStep, { control: string }>): string => {
    switch (s.control) {
      case "wait":
        return t("rules.ctl.waitText", { n: s.sec });
      case "waitEvent":
        return t("rules.ctl.waitEventText", { name: trigger(s.event), n: s.sec });
      case "ask":
        return t("rules.ctl.askText", { text: s.text, role: role(s.roleId) });
      case "escalate":
        return t("rules.ctl.escalateText", { roles: s.levels.map((l) => role(l.roleId)).join(" → ") });
      case "check":
        return t("rules.ctl.checkText", { what: word(`rules.check.${s.what}`, s.what), target: target(s.target) });
      case "after":
        return t("rules.ctl.afterText", { n: s.sec });
      default:
        return t("rules.ctl.abort");
    }
  };
  const runAt = ({ runAt: at }: RuleContent): string => {
    if (!at) return "—";
    const days = at.days.length === 7 ? t("rules.everyDay") : at.days.map((d) => word(`rules.dow.${d}`, "")).join(", ");
    return [days, at.time, at.everyMin && t("rules.everyMin", { n: at.everyMin })].filter(Boolean).join(" · ");
  };
  const stepWithBranches = (s: RuleStep): string =>
    hasBranches(s) ? t("rules.sum.branches", { step: step(s), yes: s.yes.length, no: s.no.length }) : step(s);
  const summary = (c: RuleContent): string => {
    const join = c.whenLogic === "any" ? "rules.sum.or" : "rules.sum.and";
    const when =
      c.start === "event"
        ? t("rules.sum.event", {
            events: c.triggers.map(trigger).join(` ${t(join)} `) || t("rules.sum.noEvent"),
            n: c.windowSec,
          })
        : c.start === "schedule"
          ? t("rules.sum.schedule", { when: runAt(c) })
          : t("rules.sum.manual");
    const and = c.condLogic === "any" ? "rules.sum.or" : "rules.sum.and";
    const cond = c.conditions.map(condition).join(` ${t(and)} `);
    const then = c.steps.map(stepWithBranches).join(", ") || t("rules.sum.noSteps");
    return cond ? t("rules.sum.full", { when, cond, then }) : t("rules.sum.short", { when, then });
  };

  return {
    units,
    unit,
    target,
    targetKind,
    event,
    trigger,
    condition,
    step,
    actionLabel,
    absent,
    runAt,
    summary,
    role,
    rule,
    schedule,
    events,
    actions,
  };
}
export type RuleWords = ReturnType<typeof useRuleWords>;
