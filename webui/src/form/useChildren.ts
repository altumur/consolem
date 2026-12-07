import { useQueries, useQuery } from "@tanstack/react-query";
import type { Unit } from "../core/api/gen/contract.schemas";
import { childrenQuery, unitQuery } from "../core/units/queries";

/** Объекты под объектом, каждый — свежий. Не прочитаны — null. */
export function useChildren(uid: string): Unit[] | null {
  const list = useQuery(childrenQuery(uid)).data;
  const units = useQueries({ queries: (list ?? []).map((u) => unitQuery(u.uid)) });
  if (!list) return null;
  // Отказ — объект удалили
  return list.flatMap((u, i) => (units[i]?.error ? [] : [units[i]?.data ?? u]));
}

/** То же списком; объекта нет или его дети не прочитаны — пусто. */
export function useChildList(uid: string | null): Unit[] {
  const { data } = useQuery({ ...childrenQuery(uid ?? ""), enabled: uid !== null });
  return data ?? [];
}
