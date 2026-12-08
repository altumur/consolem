import { useQuery } from "@tanstack/react-query";
import { getTreePaths } from "../../../core/api/gen/contract";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useSystem } from "../../../core/kinds/SystemProvider";
import type { Places } from "../rec/rules";

/** Где камера: правило называет и папку, в которой лежит папка камеры. */
export function usePlaces(unit: Unit): Places {
  const { can, layouts } = useSystem();
  const { uid } = unit;
  const layout = layouts[0]?.id ?? "";
  const path = useQuery({
    queryKey: ["path", layout, uid],
    enabled: layout !== "" && can("getTreePaths"),
    staleTime: 60_000,
    queryFn: () => getTreePaths({ layout, ids: uid }),
  });
  const above = path.data?.items[0]?.chains.flat().map((n) => n.id) ?? [];
  const { serverId } = unit.properties;
  const own = [uid, unit.parentId, unit.domainId, serverId].filter((x): x is string => typeof x === "string");
  return new Set([...own, ...(unit.folders ?? []), ...above]);
}
