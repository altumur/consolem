import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { schedulesQuery } from "../../core/schedules";
import { unitsQuery } from "../../core/units/lists";
import { isRecordMode, type RecordMode } from "./device";

/** Домен, в который добавляют: серверы, хранилища, расписания. */
export interface Facts {
  domainId: string;
  servers: readonly Unit[];
  /** Сервер, на который встаёт устройство, если человек его не выбрал */
  firstServer: string;
  offline: ReadonlySet<string>;
  /** Хранилища, куда камеры сервера пишут сами */
  archives: (serverId: string) => readonly Unit[];
  modes: (archiveId: string) => readonly RecordMode[];
  schedules: readonly { id: string; name: string }[];
}

export function useFacts(domainId: string): Facts {
  const { kinds, can } = useSystem();
  const on = domainId !== "";
  const servers = useQuery({
    ...unitsQuery({ implements: "vms.server/1", domainId }),
    enabled: on && hasProfile(kinds, "vms.server/1"),
  }).data?.filter((s) => s.properties["allocated"] !== false);
  const archives = useQuery({
    ...unitsQuery({ implements: "vms.archive/1", domainId }),
    enabled: on && hasProfile(kinds, "vms.archive/1"),
  }).data?.filter((a) => a.properties["admits"] !== false && kinds.get(a.kind)?.["x-archive"]?.admits !== false);
  const schedules = useQuery({ ...schedulesQuery, enabled: on && can("listSchedules"), staleTime: 60_000 }).data;
  const list = servers ?? [];
  const alive = list.find((s) => s.status?.link !== "offline") ?? list[0];
  return {
    domainId,
    servers: list,
    firstServer: alive?.uid ?? "",
    offline: new Set(list.filter((s) => s.status?.link === "offline").map((s) => s.uid)),
    // Своё хранилище сервера — раньше сетевого
    archives: (serverId) => [
      ...(archives ?? []).filter((a) => a.parentId === serverId),
      ...(archives ?? []).filter((a) => a.parentId === null),
    ],
    modes: (archiveId) => {
      const kind = archives?.find((a) => a.uid === archiveId)?.kind ?? "";
      const named = kinds.get(kind)?.["x-archive"]?.recordModes.filter(isRecordMode);
      return [
        "none",
        ...(named?.length ? named : (["always", "motion", "sched"] as const)).filter((m) => m !== "none"),
      ];
    },
    schedules: schedules ?? [],
  };
}
