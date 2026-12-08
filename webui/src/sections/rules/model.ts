import type {
  Rule,
  RuleAbort,
  RuleAction,
  RuleAfter,
  RuleAsk,
  RuleCheck,
  RuleContent,
  RuleEscalate,
  RuleStep,
  RuleTarget,
  RuleTrigger,
  RuleWait,
  RuleWaitEvent,
} from "../../core/api/gen/contract.schemas";

export type UnitStep = Extract<RuleAction, { type: "unitAction" }>;
export type SystemStep = Extract<RuleAction, { source: string }>;
export type ControlStep = RuleWait | RuleWaitEvent | RuleAsk | RuleEscalate | RuleCheck | RuleAfter | RuleAbort;
export type BranchStep = RuleWaitEvent | RuleAsk | RuleCheck;

export const isControl = (s: RuleStep): s is ControlStep => "control" in s;
export const isUnitStep = (s: RuleStep): s is UnitStep => "type" in s && s.type === "unitAction";
export const isSystemStep = (s: RuleStep): s is SystemStep => !isControl(s) && !isUnitStep(s);
export const hasBranches = (s: RuleStep): s is BranchStep => isControl(s) && "yes" in s;

export const DEPTH_MAX = 2;
export const NO_TARGET: RuleTarget = { include: [], exclude: [], gone: [], fromEvent: false };
export const FROM_EVENT: RuleTarget = { ...NO_TARGET, fromEvent: true };

export const isEmptyTarget = (t: RuleTarget | null | undefined) =>
  !t || (!t.include.length && !t.gone.length && !t.fromEvent);

/** Содержимое правила без служебных полей: его правят, сохраняют и сравнивают. */
export function contentOf(r: Rule | RuleContent): RuleContent {
  return {
    name: r.name,
    enabled: r.enabled,
    logOnly: r.logOnly,
    logOnlySince: r.logOnlySince,
    start: r.start,
    runMode: r.runMode,
    operatorMenu: r.operatorMenu,
    ratePerMinute: r.ratePerMinute,
    windowSec: r.windowSec,
    ...(r.whenLogic && { whenLogic: r.whenLogic }),
    ...(r.condLogic && { condLogic: r.condLogic }),
    runAt: r.runAt,
    repeat: r.repeat,
    triggers: r.triggers,
    conditions: r.conditions,
    steps: r.steps,
    owner: r.owner,
    purpose: r.purpose,
    serverId: r.serverId,
    runAsRoleId: r.runAsRoleId,
    allowChain: r.allowChain,
    ...(r.labels && { labels: r.labels }),
    ...(r.validForSec !== undefined && { validForSec: r.validForSec }),
  };
}

export function emptyRule(start: RuleContent["start"], name: string): RuleContent {
  return {
    name,
    enabled: false,
    logOnly: false,
    logOnlySince: null,
    start,
    runMode: start === "manual" ? "manual" : "always",
    operatorMenu: false,
    ratePerMinute: 6,
    windowSec: 0,
    runAt: start === "schedule" ? { days: [1, 2, 3, 4, 5, 6, 7], time: "10:00" } : null,
    repeat: "skip",
    triggers: [],
    conditions: [],
    steps: [],
    owner: "",
    purpose: "",
    serverId: null,
    runAsRoleId: null,
    allowChain: true,
  };
}

export type RuleMode = "off" | "watch" | "work";
export const modeOf = (r: Pick<Rule, "enabled" | "logOnly">): RuleMode =>
  !r.enabled ? "off" : r.logOnly ? "watch" : "work";
export const modeSet = (mode: RuleMode) => ({ enabled: mode !== "off", logOnly: mode === "watch" });

/** Окно сбора событий нужно, только когда ждут все события, а их больше одного. */
export function withTriggers(c: RuleContent, triggers: RuleTrigger[]): RuleContent {
  return withWindow({ ...c, triggers });
}
export function withWindow(c: RuleContent): RuleContent {
  const needed = c.triggers.length > 1 && c.whenLogic !== "any";
  return { ...c, windowSec: needed ? c.windowSec || 30 : 0 };
}

/** Уточнение события. Запись — из выбранного списка, а «нет ни в одном списке» — без списка: иначе сервер откажет. */
export function withMatch(match: RuleTrigger["match"], name: string, value: unknown): RuleTrigger["match"] {
  const drop = value === "none" && name === "presence" ? ["listId", "entryId"] : name === "listId" ? ["entryId"] : [];
  return Object.fromEntries(
    Object.entries({ ...match, [name]: value }).filter(([key, v]) => v !== undefined && !drop.includes(key)),
  );
}

/** Все шаги правила подряд, со вложенными. */
export function allSteps(steps: readonly RuleStep[]): RuleStep[] {
  return steps.flatMap((s) => (hasBranches(s) ? [s, ...allSteps(s.yes), ...allSteps(s.no)] : [s]));
}
/** Сколько шагов пропадёт вместе с этим. */
export const nestedCount = (s: RuleStep) => allSteps([s]).length - 1;

export function moved<T>(list: readonly T[], i: number, by: number): T[] {
  const item = list[i];
  if (item === undefined || !(i + by in list)) return [...list];
  return list.toSpliced(i, 1).toSpliced(i + by, 0, item);
}

function targetsOf(c: RuleContent): (RuleTarget | null | undefined)[] {
  return [
    ...c.triggers.map((t) => t.target),
    ...c.conditions.map((x) => x.target),
    ...allSteps(c.steps).map((s) =>
      isUnitStep(s)
        ? s.target
        : isControl(s)
          ? "event" in s
            ? s.event.target
            : "target" in s
              ? s.target
              : null
          : null,
    ),
  ];
}
/** Объекты, которые правило называет: их имена читают с сервера. */
export function unitIds(contents: readonly RuleContent[]): string[] {
  const ids = contents.flatMap(targetsOf).flatMap((t) => (t ? [...t.include.map((i) => i.uid), ...t.exclude] : []));
  return [...new Set(ids)].sort();
}

/** У правила ошибка: сервер его не исполнит. */
export const isBroken = (r: Rule) => r.status?.state === "refused" || r.status?.state === "unfit";
export const isMuted = (r: Rule, now: number) => r.mute !== null && Date.parse(r.mute.until) > now;

/** Карточка, у которой показать ошибку сервера. */
export type ErrorPlace = "rule" | "triggers" | "conditions" | "steps" | "passport";
export function errorPlace(field: string | undefined, issue: string): ErrorPlace {
  const where = (field ?? "").replace(/^\//, "").split(/[./]/)[0];
  if (where === "triggers" || where === "start" || where === "match" || where === "runAt") return "triggers";
  if (where === "conditions" || where === "steps") return where;
  if (where === "serverId" || where === "runAsRoleId" || where === "labels") return "passport";
  if (/^(trigger\.|rule\.(noTrigger|noWindow|extraWindow|noRunAt|noEvery))/.test(issue)) return "triggers";
  if (issue.startsWith("cond.")) return "conditions";
  if (/^(action|control|chain|escalate)\.|^rule\.(noAction|tooDeep|crossDomain)/.test(issue)) return "steps";
  return "rule";
}

export type RuleFilter = "all" | "work" | "watch" | "off" | "err" | "never" | "muted";
export const FILTERS: readonly RuleFilter[] = ["all", "work", "watch", "off", "err", "never", "muted"];
export function passes(r: Rule, filter: RuleFilter, fired: boolean, now: number): boolean {
  switch (filter) {
    case "all":
      return true;
    case "err":
      return isBroken(r);
    case "never":
      return !fired;
    case "muted":
      return isMuted(r, now);
    default:
      return modeOf(r) === filter;
  }
}
