import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import type { RuleFire } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { firesQuery } from "./queries";

const combine = (results: UseQueryResult<{ id: string; list: RuleFire[] }>[]): ReadonlyMap<string, RuleFire[]> =>
  new Map(results.flatMap(({ data }) => (data?.list.length ? [[data.id, data.list] as const] : [])));

/** Запуски правил; правило без запусков в ответ не входит. Общего списка запусков в контракте нет — читаем по правилу. */
export function useFires(ids: readonly string[]): ReadonlyMap<string, RuleFire[]> {
  const { can } = useSystem();
  return useQueries({
    queries: (can("listRuleFires") ? ids : []).map((id) => ({
      ...firesQuery(id),
      staleTime: 30_000,
      select: (list: RuleFire[]) => ({ id, list }),
    })),
    combine,
  });
}

/** Правило запускалось по-настоящему */
export const realFires = (list: readonly RuleFire[] = []) => list.filter((f) => f.by !== "test");
export const fired = (fires: ReadonlyMap<string, RuleFire[]>, id: string) => realFires(fires.get(id)).length > 0;

/** Сколько действий запуска получилось: «частично 1 из 2» */
export function doneOf({ steps }: RuleFire): { ok: number; all: number } {
  const acts = steps.filter((s) => !s.control);
  return { ok: acts.filter((s) => s.state === "ok" || s.state === "would").length, all: acts.length };
}
