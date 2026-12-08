import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { kindsOfView, unitsQuery } from "../../core/units/lists";

/** Службы сервера: те, что на нём работают, и те, что лежат под ним. undefined — ещё не прочитаны. */
export function useServices({ uid }: Unit): Unit[] | undefined {
  const system = useSystem();
  const kind = kindsOfView(system, "sys");
  const working = useQuery(unitsQuery({ serverId: uid, kind })).data;
  const own = useQuery(unitsQuery({ parentId: uid, kind })).data;
  if (!working || !own) return undefined;
  // Динамик камеры того же вида, что динамик сервера, — не служба
  const all = [...working.filter((u) => u.parentId === null), ...own].filter(
    (u) => !isOf(system, u.kind, "vms.archive/1") && !isOf(system, u.kind, "vms.server/1"),
  );
  return [...new Map(all.map((u) => [u.uid, u])).values()].sort((a, b) => a.name.localeCompare(b.name));
}
