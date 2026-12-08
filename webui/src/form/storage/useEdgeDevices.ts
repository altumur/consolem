import { useQueries, useQuery } from "@tanstack/react-query";
import { listUnits } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { allPages, childrenQuery } from "../../core/units/queries";

/** Встроенное хранилище и чьё оно. */
export interface EdgeDevice {
  edge: Unit;
  /** Камера или регистратор */
  owner: Unit;
  onRecorder: boolean;
  /** Камеры, чьи записи на нём лежат */
  cameras: Unit[];
}

/** Камера или регистратор встроенных хранилищ и их камеры. */
export function useEdgeDevices(edges: readonly Unit[]): { list: EdgeDevice[]; ready: boolean } {
  const system = useSystem();
  const { limits } = system;
  const ids = [...new Set(edges.flatMap((e) => e.parentId ?? []))];
  const owners = useQuery({
    queryKey: ["units", "owners", ...ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const parts: string[][] = [];
      for (let i = 0; i < ids.length; i += limits.idsMax) parts.push(ids.slice(i, i + limits.idsMax));
      return (await Promise.all(parts.map((part) => listUnits({ ids: part.join(",") })))).flatMap((p) => p.items);
    },
  });
  const byUid = new Map((owners.data ?? []).map((u) => [u.uid, u]));
  const isCamera = (u: Unit) => isOf(system, u.kind, "vms.camera/1");
  const recorders = [...byUid.values()].filter((u) => !isCamera(u));
  const inside = useQueries({ queries: recorders.map((u) => childrenQuery(u.uid)) });
  const camerasOf = new Map(recorders.map((u, i) => [u.uid, (inside[i]?.data ?? []).filter(isCamera)]));
  const list = edges.flatMap((edge): EdgeDevice[] => {
    const owner = byUid.get(edge.parentId ?? "");
    if (!owner) return [];
    const onRecorder = !isCamera(owner);
    return [{ edge, owner, onRecorder, cameras: onRecorder ? (camerasOf.get(owner.uid) ?? []) : [owner] }];
  });
  return { list, ready: !ids.length || (!owners.isPending && inside.every((q) => !q.isPending)) };
}

export function useEdgeUnits(domainId: string | null) {
  const { can, limits } = useSystem();
  return useQuery({
    queryKey: ["units", "edges", domainId],
    enabled: can("listUnits") && domainId !== null,
    // Состояние репликации меняется без новой версии объекта
    refetchInterval: 30_000,
    queryFn: () =>
      allPages((page) =>
        listUnits({ implements: "vms.edge/1", domainId: domainId ?? "", limit: limits.pageMax, ...page }),
      ),
  });
}

/** Все встроенные хранилища домена или одного сервера. */
export function useEdges(domainId: string | null, serverId: string | null = null) {
  const edges = useEdgeUnits(domainId);
  const { list, ready } = useEdgeDevices(edges.data ?? []);
  return {
    list: list.filter((d) => serverId === null || d.owner.properties["serverId"] === serverId),
    ready: edges.isSuccess && ready,
    error: edges.error,
    retry: () => void edges.refetch(),
  };
}
