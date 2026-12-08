import type { RuleContent, RuleStep, RuleTarget } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useWord } from "../../core/i18n/useWord";
import { useSystem } from "../../core/kinds/SystemProvider";
import { actionFields, eventOf, systemKey } from "./catalog";
import {
  allSteps,
  DEPTH_MAX,
  hasBranches,
  isControl,
  isEmptyTarget,
  isUnitStep,
  type ControlStep,
  type SystemStep,
  type UnitStep,
} from "./model";
import { useLists, useReference, useRoles } from "./queries";
import { STEPS } from "./stepTable";
import type { RuleWords } from "./words";

type Values = Readonly<Record<string, unknown>>;
const LEVELS_MAX = 5;
const RANGES: Readonly<Record<string, readonly [number, number]>> = {
  preSec: [0, 3600],
  fps: [1, 120],
  speed: [1, 100],
  holdSec: [0, 86_400],
};
const within = (v: unknown, min: number, max: number) => Number(v) >= min && Number(v) <= max;
const isBlank = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
const depth = (steps: readonly RuleStep[]): number =>
  Math.max(0, ...steps.map((s) => (hasBranches(s) ? 1 + depth([...s.yes, ...s.no]) : 0)));

/** Что мешает правилу работать: то же, что проверит сервер, но сразу при правке. Пусто — ничего. */
export function useRuleProblem(words: RuleWords) {
  const t = useT();
  const text = useText();
  const word = useWord();
  const { kinds } = useSystem();
  const { rules, schedules } = useLists();
  const roles = useRoles();
  const declared = useReference()?.ruleActions;
  const eventName = (x: { event: string }) => words.event({ event: x.event, match: {} });
  const noUnit = (name: string) => t("rules.bad.unit", { name });

  const startProblem = (c: RuleContent): string => {
    if (c.start === "event") {
      if (!c.triggers.length) return t("rules.bad.noEvent");
      if (c.triggers.length > 1 && c.whenLogic !== "any" && !c.windowSec) return t("rules.bad.window");
      for (const x of c.triggers) {
        const problem = isEmptyTarget(x.target) ? noUnit(eventName(x)) : words.fields.problem(x);
        if (problem) return problem;
      }
      return "";
    }
    if (c.start !== "schedule") return "";
    if (!c.runAt?.days.length || !/^\d\d:\d\d$/.test(c.runAt.time)) return t("rules.bad.runAt");
    return c.runAt.everyMin && !within(c.runAt.everyMin, 1, 10_080) ? t("rules.bad.every") : "";
  };
  const conditionProblem = (c: RuleContent): string => {
    for (const x of c.conditions) {
      if (x.kind === "mode") continue;
      if (x.kind === "time") {
        if (!schedules.some((s) => s.id === x.scheduleId)) return t("rules.bad.schedule");
      } else if (isEmptyTarget(x.target)) return noUnit(word(`rules.cond.${x.kind}`, x.kind));
    }
    return "";
  };
  /** «Устройство из события», а события от такого устройства нет */
  const noSource = (c: RuleContent, target: RuleTarget | null, own: readonly string[]) =>
    !!target?.fromEvent &&
    !(c.start === "event" && c.triggers.some((x) => words.eventKinds(x).some((k) => own.includes(k))));
  const hasEnd = (c: RuleContent) =>
    c.start === "event" && c.triggers.some((x) => eventOf(words.events, x)?.event.ends);

  const controlProblem = (c: RuleContent, s: ControlStep): string => {
    const name = t(`rules.ctl.${s.control}`);
    const bad = (
      what: "sec" | "text" | "role" | "levels" | "levelRole" | "wait" | "noEnd" | "depth" | "unit" | "source",
    ) => t(`rules.bad.${what}`, { name, max: LEVELS_MAX });
    if (s.control === "waitEvent" && isEmptyTarget(s.event.target)) return bad("unit");
    const field = s.control === "waitEvent" ? words.fields.problem(s.event) : "";
    if (field) return field;
    if (s.control === "ask") {
      if (!s.text.trim()) return bad("text");
      if (!roles.some((r) => r.id === s.roleId)) return bad("role");
    }
    if (s.control === "check") {
      if (isEmptyTarget(s.target)) return bad("unit");
      if (noSource(c, s.target, words.checkKinds(s.what))) return bad("source");
      if (s.depthSec !== undefined && !within(s.depthSec, 1, 86_400)) return bad("depth");
    }
    if (s.control === "escalate") {
      if (!s.levels.length || s.levels.length > LEVELS_MAX) return bad("levels");
      if (s.levels.some((l) => !roles.some((r) => r.id === l.roleId))) return bad("levelRole");
      if (s.levels.slice(0, -1).some((l) => !within(l.waitMin, 1, 120))) return bad("wait");
      if (s.stop === "reset" && !hasEnd(c)) return bad("noEnd");
    }
    return "sec" in s && !within(s.sec, 1, 3600) ? bad("sec") : "";
  };
  /** Подпись первого незаполненного поля */
  const emptyField = (s: UnitStep | SystemStep, key: string, values: Values): string => {
    const known = STEPS[key];
    if (known) {
      const id = known.fields.find((f) => !f.optional && (f.on?.(values) ?? true) && isBlank(values[f.id]))?.id;
      return id === undefined ? "" : word(`rules.param.${key}.${id}`, word(`rules.param.${id}`, id));
    }
    if (isUnitStep(s)) {
      const { fields, required } = actionFields(kinds, s.action, words.targetKind(s.target), values);
      const id = required.find((x) => isBlank(values[x]));
      const label = fields.find(([x]) => x === id)?.[1]["x-label"];
      return id === undefined ? "" : label ? text(label) : id;
    }
    return (
      declared?.find((a) => systemKey(a) === key)?.fields.find((f) => !f.optional && isBlank(values[f.id]))?.id ?? ""
    );
  };
  const numberProblem = (key: string, name: string, values: Values): string => {
    for (const [id, [min, max]] of Object.entries(RANGES))
      if (STEPS[key]?.fields.some((f) => f.id === id) && !isBlank(values[id]) && !within(values[id], min, max)) {
        const field = word(`rules.param.${key}.${id}`, word(`rules.param.${id}`, id));
        return t("rules.bad.range", { name, field, min, max });
      }
    const { duration, minutes } = values;
    if (key === "record" && (duration === "min" || duration === "minOrEvent") && !(Number(minutes) > 0))
      return t("rules.bad.minutes", { name });
    if (key === "detect" && !within(minutes, 1, 1440)) return t("rules.bad.detect", { name });
    if (key === "scan" && !Number(values["beforeSec"] ?? 60) && !Number(values["afterSec"] ?? 60))
      return t("rules.bad.scan", { name });
    return "";
  };
  const actionProblem = (c: RuleContent, s: UnitStep | SystemStep, self: string | null): string => {
    const unit = isUnitStep(s);
    const key = unit ? s.action : systemKey(s);
    const values: Values = unit ? s.params : { ...s };
    const name = word(`rules.step.${key}`, words.actionHead(s));
    if (unit) {
      if (!words.actions.some((a) => a.id === s.action)) return t("rules.absent", { name: words.actionHead(s) });
      if (isEmptyTarget(s.target)) return noUnit(name);
    }
    if (key === "rule.runrule" && !unit && s.ruleId) {
      const run = rules.find((r) => r.id === s.ruleId);
      if (s.ruleId === self) return t("rules.issue.chain.self");
      if (!run) return t("rules.bad.runGone");
      if (!run.allowChain) return t("rules.bad.chain", { name: run.name });
    }
    const field = emptyField(s, key, values);
    if (field) return t("rules.bad.field", { name, field });
    if (unit && noSource(c, s.target, words.actionKinds(s.action))) return t("rules.bad.source", { name });
    if (key === "record" && values["duration"] === "endEvent" && isBlank(values["endEvents"]))
      return t("rules.bad.ends");
    if (key === "record" && values["duration"] === "event" && !hasEnd(c)) return t("rules.bad.recordEnd");
    return unit ? numberProblem(s.action, name, values) : "";
  };
  const stepProblem = (c: RuleContent, self: string | null): string => {
    const steps = allSteps(c.steps);
    if (steps.every(isControl)) return t("rules.bad.noAction");
    if (depth(c.steps) > DEPTH_MAX) return t("rules.bad.deep");
    for (const s of steps) {
      const problem = isControl(s) ? controlProblem(c, s) : actionProblem(c, s, self);
      if (problem) return problem;
    }
    return "";
  };
  const limitProblem = (c: RuleContent): string => {
    if (!within(c.ratePerMinute, 1, 600)) return t("rules.bad.rate");
    return within(c.validForSec ?? 30, 10, 600) ? "" : t("rules.bad.valid");
  };
  return (c: RuleContent, self: string | null): string =>
    startProblem(c) || conditionProblem(c) || stepProblem(c, self) || limitProblem(c);
}
