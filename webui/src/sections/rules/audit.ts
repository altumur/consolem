import type { Rule, RuleContent } from "../../core/api/gen/contract.schemas";
import { allSteps, isBroken, isMuted, isSystemStep } from "./model";

export const FINDINGS = ["err", "loop", "offline", "never", "longWatch", "longMute", "same"] as const;
export interface Finding {
  code: (typeof FINDINGS)[number];
  rules: Rule[];
}
const DAY = 86_400_000;

/** Что проверить в правилах: каждая находка — правило или группа правил. */
export function findings(rules: readonly Rule[], fired: (id: string) => boolean, now: number): Finding[] {
  const one = (code: Finding["code"], test: (r: Rule) => boolean) =>
    rules.filter(test).map((r): Finding => ({ code, rules: [r] }));
  const age = (at: string | null | undefined) => (at ? now - Date.parse(at) : 0);
  return [
    ...one("err", isBroken),
    ...loops(rules).map((list): Finding => ({ code: "loop", rules: list })),
    ...one("offline", (r) => r.status?.state === "unchecked"),
    ...one("never", (r) => r.enabled && r.start !== "manual" && !fired(r.id)),
    ...one("longWatch", (r) => r.enabled && r.logOnly && age(r.logOnlySince) > 7 * DAY),
    ...one("longMute", (r) => isMuted(r, now) && age(r.mute?.since) > DAY),
    ...sameEvents(rules).map((list): Finding => ({ code: "same", rules: list })),
  ];
}

/** Правила, которые по кругу запускают друг друга. */
export function loops(rules: readonly Rule[]): Rule[][] {
  const next = new Map(
    rules.map((r) => [
      r.id,
      allSteps(r.steps).flatMap((s) => (isSystemStep(s) && s.action === "runrule" && s.ruleId ? [s.ruleId] : [])),
    ]),
  );
  const reach = (from: string) => {
    const seen = new Set<string>();
    const queue = [...(next.get(from) ?? [])];
    for (let id = queue.pop(); id !== undefined; id = queue.pop())
      if (!seen.has(id)) {
        seen.add(id);
        queue.push(...(next.get(id) ?? []));
      }
    return seen;
  };
  const reached = new Map(rules.map((r) => [r.id, reach(r.id)]));
  const taken = new Set<string>();
  return rules.flatMap((r) => {
    if (taken.has(r.id) || !reached.get(r.id)?.has(r.id)) return [];
    const loop = rules.filter((x) => reached.get(r.id)?.has(x.id) && reached.get(x.id)?.has(r.id));
    for (const x of loop) taken.add(x.id);
    return [loop];
  });
}

/** Что слушает правило: «событие|объект». Области не раскрываем: их состав знает сервер. */
function listens(c: Pick<RuleContent, "start" | "triggers">): string[] {
  if (c.start !== "event") return [];
  return c.triggers.flatMap((t) => (t.target?.include ?? []).map((i) => `${t.event}|${i.uid}`));
}
/** Правила, которых запускает то же событие того же объекта; порядок — как выполняет сервер. */
export function sharing(id: string, content: RuleContent, rules: readonly Rule[]): Rule[] {
  const mine = new Set(listens(content));
  const all = rules.filter((r) => r.id === id || listens(r).some((x) => mine.has(x)));
  return all.length > 1 ? all.toSorted((a, b) => a.order - b.order) : [];
}
function sameEvents(rules: readonly Rule[]): Rule[][] {
  const taken = new Set<string>();
  return rules.flatMap((r) => {
    if (taken.has(r.id) || !r.enabled) return [];
    const list = sharing(r.id, r, rules).filter((x) => x.enabled);
    for (const x of list) taken.add(x.id);
    return list.length > 1 ? [list] : [];
  });
}
