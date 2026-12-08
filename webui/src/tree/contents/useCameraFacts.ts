import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsByIds, unitsQuery } from "../../core/units/lists";
import { bindingOf } from "../../form/storage/archiveCameras";
import { rowsOf } from "../../form/storage/recording";
import { useStorages } from "../../form/storage/useVolumes";
import { identifierOf, streamText } from "./columns";
import type { Item } from "./items";

/** Что знает о камерах сервера не их строка: потоки, регистратор, запись. */
export function useCameraFacts(list: readonly Item[], serverId: string | undefined, domainId: string | null) {
  const { limits } = useSystem();
  const on = serverId !== undefined && list.length > 0;
  const streams = useQuery({
    ...unitsQuery({ implements: "vms.stream/1", ...(domainId !== null && { domainId }) }),
    enabled: on,
  });
  const parents = [...new Set(list.flatMap((i) => i.node.parentId ?? []))].filter((id) => id !== serverId);
  const owners = useQuery({
    queryKey: ["units", "owners", parents],
    enabled: on && parents.length > 0,
    queryFn: () => unitsByIds(parents, limits.idsMax),
  });
  const { archives } = useStorages(on ? domainId : null);
  const targets = archives.filter((a) => a.parentId === serverId).map((a) => a.uid);
  const ownStreams = new Map<string | null, Unit[]>();
  for (const s of streams.data ?? []) ownStreams.set(s.parentId, [...(ownStreams.get(s.parentId) ?? []), s]);
  const owner = new Map(owners.data?.map((u) => [u.uid, u]));
  const items = !on
    ? list
    : list.map((item): Item => {
        const { id, parentId, unit } = item.node;
        const props = unit?.brief ?? {};
        const nvr = owner.get(parentId ?? "")?.properties ?? null;
        return {
          ...item,
          // Лицензия видна в дереве: здесь — только работает ли камера
          state: item.state === "license" ? "run" : item.state,
          ip: item.ip || (typeof nvr?.["ip"] === "string" ? nvr["ip"] : ""),
          record: bindingOf(rowsOf(props, { properties: props }), targets),
          facts: {
            short: identifierOf(props, nvr),
            ...(streams.data && streamText(ownStreams.get(id) ?? [], props)),
          },
        };
      });
  return { items, busy: streams.isLoading, failed: streams.isError, retry: () => void streams.refetch() };
}
