import { useQuery } from "@tanstack/react-query";
import {
  getAccess,
  getTreePaths,
  listAccessGroups,
  listAccessUsers,
  listRoleObjects,
  listUnits,
} from "../../../core/api/gen/contract";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { isOf } from "../../../core/kinds/abilities";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { allPages } from "../../../core/units/queries";
import { roleLevel, userLevel, type RoleLevel, type UserLevel } from "./levels";

const PAGE = 1000;
export interface CameraAccess {
  /** Имена папок и домена: uid → имя; домен — корневая папка */
  names: ReadonlyMap<string, { name: string; root: boolean }>;
  /** Папки, в которых лежит камера */
  folders: string[];
  roles: RoleLevel[];
  users: UserLevel[];
}

/** Кто видит камеру и почему. */
export function useCameraAccess(unit: Unit) {
  const system = useSystem();
  const reference = useQuery(referenceQuery).data?.access;
  const read = useQuery({
    // Первое слово — «access»: событие прав перечитает и эту вкладку
    queryKey: ["access", "camera", unit.uid, unit.folders?.join()],
    staleTime: 0,
    queryFn: async () => {
      const [access, users, groups, paths, folders] = await Promise.all([
        getAccess(),
        allPages((page) => listAccessUsers({ limit: PAGE, ...page })),
        system.can("listAccessGroups") ? allPages((page) => listAccessGroups({ limit: PAGE, ...page })) : [],
        getTreePaths({ layout: "folders", ids: unit.uid }),
        allPages((page) => listUnits({ implements: "core.folder/1", limit: PAGE, ...page })),
      ]);
      const exceptions = new Map<string, string>();
      for (const role of access.roles) {
        if (!role.objectAccessCount || !system.can("listRoleObjects")) continue;
        const rows = await allPages((page) => listRoleObjects(role.id, { limit: PAGE, ...page }));
        const level = rows.find((r) => r.objectId === unit.uid)?.levels["cam"];
        if (typeof level === "string") exceptions.set(role.id, level);
      }
      return {
        roles: access.roles,
        users,
        groups,
        exceptions,
        chains: paths.items[0]?.chains ?? [],
        order: treeOrder(folders),
      };
    },
  });
  if (!read.data || !reference) return { data: null, error: read.error };
  const { exceptions, groups, order } = read.data;
  const isDomain = (kind: string) => isOf(system, kind, "core.domain/1");
  const chains = read.data.chains.map((chain) =>
    chain.filter((s) => isDomain(s.kind) || isOf(system, s.kind, "core.folder/1")).reverse(),
  );
  const names = new Map(chains.flat().map((s) => [s.id, { name: s.name, root: isDomain(s.kind) }]));
  const at = ([folder]: string[]) => order.indexOf(folder ?? "");
  const place = { uid: unit.uid, chains: chains.map((c) => c.map((s) => s.id)).sort((a, b) => at(a) - at(b)) };
  const roles = read.data.roles.map((r) => roleLevel(reference, r, place, exceptions.get(r.id)));
  const today = new Date().toISOString().slice(0, 10);
  const users = read.data.users.map((u) => userLevel(reference, u, groups, roles, today));
  const folders = [...new Set(place.chains.flatMap((c) => c[0] ?? []))];
  const data: CameraAccess = { names, folders, roles, users };
  return { data, error: null };
}

/** Папки по порядку дерева: папка, за ней её вложенные. */
function treeOrder(folders: readonly Unit[]): string[] {
  const inside = new Map<string, string[]>();
  for (const f of folders) {
    const above = f.parentId ?? f.domainId ?? "";
    inside.set(above, [...(inside.get(above) ?? []), f.uid]);
  }
  const under = (id: string): string[] => (inside.get(id) ?? []).flatMap((x) => [x, ...under(x)]);
  const known = new Set(folders.map((f) => f.uid));
  return [...inside.keys()].filter((id) => !known.has(id)).flatMap(under);
}
