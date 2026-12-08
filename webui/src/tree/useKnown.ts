import { queryOptions, useQuery } from "@tanstack/react-query";
import { useDomainChoice } from "../core/domain/domain";
import { useSystem } from "../core/kinds/SystemProvider";
import type { Unit } from "../core/api/gen/contract.schemas";
import { firstUnitsQuery, NO_KINDS, unitsByIds } from "../core/units/lists";
import { unitQuery } from "../core/units/queries";
import { sliceUnits } from "./sliceUnits";
import { SLICE_READ_MAX } from "./useSliceFill";

/** Полная запись объекта, если консоль её уже прочитала: его открывали или у него есть детекторы. */
export function useKnown(uid: string): Unit | undefined {
  const own = useQuery({ ...unitQuery(uid), enabled: false }).data;
  const hosts = useQuery({ ...useHostsQuery(), enabled: false }).data;
  return own ?? hosts?.get(uid);
}

/** Камеры с детекторами: их консоль читает вместе с числом среза «Детекторы». */
function useHostsQuery() {
  const { kinds, limits } = useSystem();
  const domainId = useDomainChoice();
  const kind = sliceUnits(kinds, "det")?.kinds.join(",") || NO_KINDS;
  return queryOptions({
    queryKey: ["units", "detectorHosts", domainId, kind],
    staleTime: 60_000,
    queryFn: async ({ client }): Promise<ReadonlyMap<string, Unit>> => {
      const of = { kind, ...(domainId !== null && { domainId }) };
      const list = await client.query(firstUnitsQuery(of, SLICE_READ_MAX));
      const hosts = await unitsByIds([...new Set(list.flatMap((d) => d.parentId ?? []))], limits.idsMax);
      return new Map(hosts.map((u) => [u.uid, u]));
    },
  });
}
const RETRY_MS = 5000;
/** Прочитать их для строк дерева. Не прочиталось — читаем снова: иначе номера пропали бы до перезагрузки. */
export function useReadKnown() {
  useQuery({ ...useHostsQuery(), refetchInterval: (query) => query.state.status === "error" && RETRY_MS });
}
