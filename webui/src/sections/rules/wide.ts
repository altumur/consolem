import type { RuleContent } from "../../core/api/gen/contract.schemas";
import { allSteps, isUnitStep, WIDE, type UnitStep } from "./model";
import type { RuleWords } from "./words";

export interface WideStep {
  step: UnitStep;
  n: number;
  /** «48 камер» */
  what: string;
}
/** Действия над большим числом устройств. */
export function wideSteps(c: Pick<RuleContent, "steps">, words: RuleWords): WideStep[] {
  return allSteps(c.steps)
    .filter(isUnitStep)
    .filter((s) => s.target && !s.target.fromEvent && !words.isBroken(s.target))
    .map((step) => {
      const kinds = words.actionKinds(step.action);
      const n = step.target ? words.devices(step.target, kinds).length : 0;
      return { step, n, what: words.countOf(n, kinds) };
    })
    .filter((x) => x.n > WIDE);
}
/** Состав областей всех действий уже прочитан. */
export const isWideKnown = (c: Pick<RuleContent, "steps">, words: RuleWords) =>
  allSteps(c.steps)
    .filter(isUnitStep)
    .every((s) =>
      (s.target?.include ?? []).every(
        (i) => i.area === undefined || words.inside(i.area, i.uid, words.actionKinds(s.action)) !== undefined,
      ),
    );
/** Самое широкое из них. */
export const widest = (list: readonly WideStep[]) => list.toSorted((a, b) => b.n - a.n)[0];
