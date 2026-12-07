import { queryOptions, useQuery } from "@tanstack/react-query";
import { listUnits } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitKey } from "../../core/units/queries";

const childrenQuery = (uid: string) =>
  queryOptions({
    queryKey: [...unitKey(uid), "children"],
    queryFn: () => listUnits({ parentId: uid, limit: 200 }),
  });

/** Что внутри камеры: потоки, детекторы, микрофоны, реле. */
export function useChildren(uid: string | null): Unit[] {
  const { can } = useSystem();
  const { data } = useQuery({ ...childrenQuery(uid ?? ""), enabled: uid !== null && can("listUnits") });
  return data?.items ?? [];
}

/** Потоки камеры; основной — первым. */
export function useStreams(children: Unit[]): Unit[] {
  const system = useSystem();
  return children.filter((c) => isOf(system, c.kind, "vms.stream/1")).sort((a, b) => a.uid.localeCompare(b.uid));
}

/** Встроенное хранилище камеры или её регистратора. */
export function useEdgeStorage(unit: Unit): Unit | undefined {
  const system = useSystem();
  const edgeOf = (list: Unit[]) => list.find((c) => isOf(system, c.kind, "vms.edge/1"));
  const own = edgeOf(useChildren(unit.uid));
  return edgeOf(useChildren(unit.parentId)) ?? own;
}
