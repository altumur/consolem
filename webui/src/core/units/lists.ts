import { queryOptions } from "@tanstack/react-query";
import { listUnits } from "../api/gen/contract";
import type { ListUnitsParams, Unit } from "../api/gen/contract.schemas";
import type { System } from "../kinds/system";

/** Все объекты отбора, страница за страницей. */
export async function allUnits(params: ListUnitsParams): Promise<Unit[]> {
  const out: Unit[] = [];
  let cursor: string | undefined;
  do {
    const page = await listUnits({ limit: 1000, ...params, ...(cursor && { cursor }) });
    out.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}
export const unitsQuery = (params: ListUnitsParams) =>
  queryOptions({ queryKey: ["units", "all", params], staleTime: 0, queryFn: () => allUnits(params) });

/** Отбор видов, под который ничего не подходит: пустой сервер понял бы как «все виды» */
export const NO_KINDS = "—";
/** Виды, которые показывает срез: x-ui-category.view. */
export const kindsOfView = ({ kinds }: Pick<System, "kinds">, view: string) =>
  [...kinds.values()]
    .filter((k) => k["x-ui-category"]?.some((c) => (c.view as string | undefined) === view))
    .map((k) => k.kind)
    .join(",") || NO_KINDS;
