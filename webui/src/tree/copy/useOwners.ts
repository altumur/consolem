import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsByIds } from "../../core/units/lists";

/** Кто объекты держит: устройство над объектом и сервер. */
export function useOwners(units: readonly Unit[]) {
  const system = useSystem();
  const ids = units.flatMap(above).sort();
  const { data = NONE } = useQuery({
    queryKey: ["owners", ids],
    queryFn: async () => {
      const found = new Map<string, Unit>();
      for (let next = [...new Set(ids)]; next.length;) {
        const read = await unitsByIds(next, system.limits.idsMax);
        for (const u of read) found.set(u.uid, u);
        next = [...new Set(read.flatMap(above))].filter((id) => !found.has(id) && !next.includes(id));
      }
      return found;
    },
  });
  return (unit: Unit) => {
    let owner: Unit | undefined;
    let server: Unit | undefined;
    for (let at: Unit | undefined = unit; at && !server;) {
      const up: Unit | undefined = data.get(at.parentId ?? "") ?? data.get(serverId(at));
      if (up && isOf(system, up.kind, "vms.server/1")) server = up;
      else if (up && DEVICES.some((d) => up.kind === d || isOf(system, up.kind, d))) owner ??= up;
      at = up;
    }
    return { owner, server };
  };
}

const NONE: ReadonlyMap<string, Unit> = new Map();
const DEVICES = ["vms.camera/1", "ipsrv", "acfa"];
const serverId = ({ properties: { serverId: id } }: Unit) => (typeof id === "string" ? id : "");
const above = (u: Unit) => [u.parentId ?? "", serverId(u)].filter(Boolean);
