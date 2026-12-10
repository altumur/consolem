import type { UnitKind } from "../../core/api/gen/contract.schemas";

/**
 * Параметры шага подходят к схеме команды хоть у одного вида: каждое поле объявлено, значение — из enum, если он есть.
 * Иначе включённое правило — 422 NOT_SUPPORTED, action.fieldNotDeclared (у NGP record только на минуты, без afterSec).
 */
export function paramsFit(
  kinds: ReadonlyMap<string, UnitKind>,
  action: string,
  params: Record<string, unknown>,
): boolean {
  return [...kinds.values()].some((k) =>
    (k.actions ?? []).some((a) => {
      if (a.id !== action || !a.ruleAction) return false;
      const props = (a.params?.properties ?? {}) as Record<string, { enum?: unknown[] }>;
      return Object.entries(params).every(([n, v]) => {
        const p = props[n];
        return p !== undefined && (!p.enum || p.enum.includes(v));
      });
    }),
  );
}
