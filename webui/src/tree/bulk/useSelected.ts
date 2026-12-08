import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useText } from "../../core/i18n/useText";
import { canRename, inFolders } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useBusy } from "../../core/ops/queue";
import { unitsByIds, unitsQuery } from "../../core/units/lists";
import { unitNode } from "../../core/units/queries";
import { filterItems, itemOf, type Item } from "../contents/items";
import { useSelection } from "../selection";
import { useBulk } from "./draft";
import { hasField } from "./fields";
import type { World } from "./plan";

const NONE: Unit[] = [];

/** Отмеченные объекты и те из них, кто получит изменения. */
export function useSelected() {
  const text = useText();
  const system = useSystem();
  const ids = useSelection((s) => s.ids);
  const scope = useBulk((s) => s.scope);
  const read = useQuery({
    queryKey: ["units", "bulk", [...ids]],
    placeholderData: keepPreviousData,
    staleTime: 0,
    queryFn: () => unitsByIds([...ids], system.limits.idsMax),
  });
  const servers = useQuery(unitsQuery({ implements: "vms.server/1" })).data ?? NONE;
  const names = new Map(servers.map((s) => [s.uid, s.name]));
  // Пока читается новый набор, снятых уже нет
  const units = (read.data ?? NONE).filter((u) => ids.has(u.uid));
  const items = units.map((u): Item => {
    const kind = system.kinds.get(u.kind);
    return itemOf({ ...unitNode(u), implements: kind?.implements ?? [] }, false, null, {
      kind: () => text(kind?.label) || u.kind,
      server: (uid) => names.get(uid) ?? "",
    });
  });
  const taken = new Set(filterItems(items, scope).map((i) => i.node.id));
  const offline = new Set(servers.filter((s) => s.status?.link === "offline").map((s) => s.uid));
  return { units, items, servers, offline, targets: units.filter((u) => taken.has(u.uid)), error: read.error };
}
export type Selected = ReturnType<typeof useSelected>;

/** Что о системе знает план. */
export function useWorld(offline: ReadonlySet<string>): World {
  const text = useText();
  const system = useSystem();
  const busy = useBusy();
  const archives = useArchives();
  const folders = useQuery(unitsQuery({ implements: "core.folder/1" })).data ?? NONE;
  const domains = new Map(folders.map((f) => [f.uid, f.domainId]));
  return {
    offline,
    busy,
    archives: new Map(archives.map((a) => [a.uid, a])),
    has: (unit, field) => hasField(system, unit, field),
    canRename: (unit) => canRename(system, unit),
    kindName: ({ kind }) => text(system.kinds.get(kind)?.label) || kind,
    domainOf: (folder) => domains.get(folder),
    inFolders: ({ kind }) => inFolders(system, kind),
  };
}
export const useArchives = () => useQuery(unitsQuery({ implements: "vms.archive/1" })).data ?? NONE;
export const useFolders = () => useQuery(unitsQuery({ implements: "core.folder/1" })).data ?? NONE;
