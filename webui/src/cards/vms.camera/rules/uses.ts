import type { Rule, RuleTrigger, RuleWaitEvent, UnitKind } from "../../../core/api/gen/contract.schemas";
import { flatSteps, reaches, type Places } from "../rec/rules";

/** Как правило использует камеру; code — событие или команда вида. */
export interface Use {
  what: "event" | "wait" | "condition" | "action" | "fromEvent";
  code: string;
}

/** Где в правиле камера: названа сама, её папка, сервер или домен. */
export function usesOf(rule: Rule, kind: UnitKind, uid: string, places: Places): Use[] {
  // Событие сервера ловят тем же доменом, что и событие камеры: камера тут ни при чём
  const fires = ({ event, kinds, target }: RuleTrigger) =>
    (kinds?.includes(kind.kind) ?? kind.events?.some((e) => e.id === event) === true) && reaches(target, uid, places);
  const uses: Use[] = [];
  for (const x of rule.triggers) if (fires(x)) uses.push({ what: "event", code: x.event });
  for (const c of rule.conditions) if (reaches(c.target, uid, places)) uses.push({ what: "condition", code: c.kind });
  for (const s of flatSteps(rule.steps)) {
    if ("control" in s) {
      if (s.control !== "waitEvent") continue;
      const { event } = s as RuleWaitEvent;
      if (fires(event)) uses.push({ what: "wait", code: event.event });
      continue;
    }
    if (!("type" in s) || !kind.actions?.some((a) => a.id === s.action)) continue;
    if (reaches(s.target, uid, places)) uses.push({ what: "action", code: s.action });
    else if (s.target?.fromEvent && rule.triggers.some(fires)) uses.push({ what: "fromEvent", code: s.action });
  }
  return uses;
}
