import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { listUnits } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useDrafts, type DraftStep } from "../../core/draft/drafts";
import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { allPages, unitQuery } from "../../core/units/queries";
import type { Disk, VolumePlace, VolumeProps } from "./volume";
import { archiveSpec } from "./archive";

const NONE: Unit[] = [];

/** Хранилища и тома домена. */
export function useStorages(domainId: string | null) {
  const { can, limits } = useSystem();
  const read = (what: string) => ({
    queryKey: ["units", "storages", what, domainId],
    enabled: can("listUnits") && domainId !== null,
    queryFn: () =>
      allPages((page) => listUnits({ implements: what, domainId: domainId ?? "", limit: limits.pageMax, ...page })),
  });
  const archives = useQuery(read("vms.archive/1"));
  const volumes = useQuery(read("vms.volume/1"));
  return {
    archives: archives.data ?? NONE,
    volumes: volumes.data ?? NONE,
    ready: !!archives.data && !!volumes.data,
    error: archives.error ?? volumes.error,
  };
}

/** Чьё это хранилище и какие у него тома. */
export function placeOf(system: System, archive: Unit): VolumePlace {
  const { provider, storage } = archive.properties;
  const spec = archiveSpec(system, archive.kind);
  return {
    address: spec.address,
    provider: typeof provider === "string" ? provider : null,
    object: spec.address === "bucket" || storage === "object",
    serverId: archive.parentId,
    domainId: archive.domainId ?? null,
    kind: archive.kind,
    archiveId: archive.uid,
    name: archive.name,
  };
}

/** Тома, которые ждут «Применить». */
export function plannedVolumes(system: System, steps: readonly DraftStep[]) {
  return steps.flatMap((step) => {
    const { createUnit } = step.item;
    return createUnit && isOf(system, createUnit.kind, "vms.volume/1")
      ? [{ step, name: createUnit.name ?? "", archiveId: step.item.uid, properties: createUnit.properties }]
      : [];
  });
}

interface ServerDisk {
  disk: string;
  sizeBytes: number;
  system?: boolean;
  freeBytes?: number;
}

/** Диски сервера хранилища: сколько на них места и чем они заняты. self — том, который правят. */
export function useDisks(place: VolumePlace, self?: Unit): Disk[] {
  const system = useSystem();
  const { serverId, archiveId, address } = place;
  const server = useQuery({ ...unitQuery(serverId ?? ""), enabled: serverId !== null && address === "disk" });
  const { archives, volumes } = useStorages(place.domainId);
  const steps = useDrafts((s) => s.steps);
  return useMemo(() => {
    const list = server.data?.status?.observed?.["disks"];
    const disks = Array.isArray(list) ? (list as ServerDisk[]) : [];
    const here = new Map(archives.filter((a) => a.parentId === serverId).map((a) => [a.uid, a]));
    const saved = volumes
      .filter((v) => v.uid !== self?.uid && here.has(v.parentId ?? ""))
      .map((v) => ({ archiveId: v.parentId ?? "", properties: v.properties, planned: false }));
    const planned = plannedVolumes(system, Object.values(steps).flat())
      .filter((v) => here.has(v.archiveId))
      .map((v) => ({ ...v, properties: v.properties, planned: true }));
    return disks.map((d): Disk => {
      const on = [...saved, ...planned].filter((v) => v.properties["disk"] === d.disk);
      // Раздел занимает диск целиком — даже у этого хранилища он важнее, чем «уже том», как в старой
      const part = on.find((v) => v.properties["mode"] === "part");
      const mine = on.some((v) => v.archiveId === archiveId);
      const bytes = (v: { properties: VolumeProps }) => Number(v.properties["sizeBytes"] ?? 0);
      // Сервер вычел свои тома; место этого тома доступно ему же, а тома из плана ещё не созданы
      const own = self?.properties["disk"] === d.disk ? bytes(self) : 0;
      const waits = on.filter((v) => v.planned).reduce((sum, v) => sum + bytes(v), 0);
      return {
        disk: d.disk,
        sizeBytes: d.sizeBytes,
        system: d.system === true,
        free: d.freeBytes === undefined ? null : Math.max(0, d.freeBytes + own - waits),
        taken: part ? { by: here.get(part.archiveId)?.name ?? "" } : mine ? { by: null } : null,
        others: on.length,
      };
    });
  }, [server.data, archives, volumes, steps, system, serverId, archiveId, self]);
}
