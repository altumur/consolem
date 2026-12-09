import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { getDiscovery, startDiscovery, stopDiscovery } from "../../core/api/gen/contract";
import type { Discovery, DiscoveryStart } from "../../core/api/gen/contract.schemas";
import { ApiError } from "../../core/api/problem";
import { useStreamMessages } from "../../core/units/Live";
import { useAddKept } from "./store";

const key = (domainId: string) => ["add", "discovery", domainId] as const;
const POLL_MS = 2000;

/** Поиск в сети домена со всеми найденными. */
const discoveryQuery = (domainId: string) =>
  queryOptions({
    queryKey: key(domainId),
    staleTime: 0,
    queryFn: async (): Promise<Discovery> => {
      const first = await getDiscovery(domainId);
      const candidates = [...first.candidates];
      let cursor = first.nextCursor;
      while (cursor !== undefined) {
        const page = await getDiscovery(domainId, { cursor });
        candidates.push(...page.candidates);
        cursor = page.nextCursor;
      }
      return { ...first, candidates };
    },
  });

/** Тело запуска: категория ip — умолчание контракта, её не шлём, как старая. */
function bodyOf({ category, ...rest }: DiscoveryStart): DiscoveryStart {
  return category && category !== "ip" ? { ...rest, category } : rest;
}

/** Найденное в сети и ход поиска. where — где искать: новое место — новый поиск. */
export function useDiscovery(domainId: string, where: DiscoveryStart) {
  const client = useQueryClient();
  const read = useQuery({
    ...discoveryQuery(domainId),
    // Поток сообщает о находках; опрос — на случай, если события потерялись
    refetchInterval: ({ state }) => (state.data?.state === "searching" ? POLL_MS : false),
  });
  const again = () => client.invalidateQueries({ queryKey: key(domainId) });
  useStreamMessages((m) => {
    if (m.type.startsWith("discovery.")) void again();
  });
  // «Остановить» до ответа на запуск ждёт его: раньше останавливать нечего
  const scope = { id: `discovery ${domainId}` };
  const start = useMutation({
    scope,
    mutationFn: async () => {
      try {
        await startDiscovery(domainId, bodyOf(where));
      } catch (e) {
        if (!(e instanceof ApiError) || e.problem?.code !== "BUSY") throw e;
        // Поиск уже идёт. В другом месте — остановить; тот же — подхватить
        const now = await getDiscovery(domainId);
        const same =
          (now.serverId ?? undefined) === where.serverId && (now.category ?? "ip") === (where.category ?? "ip");
        if (same) return;
        await stopDiscovery(domainId);
        await startDiscovery(domainId, bodyOf(where));
      }
    },
    onSettled: again,
  });
  const stop = useMutation({ scope, mutationFn: () => stopDiscovery(domainId), onSettled: again });
  const { serverId, category } = where;
  // Вернулись на вкладку мастера: найденное на месте, снова не ищем
  const [sought, setSought] = useAddKept("net.sought", "");
  const begin = useEffectEvent(() => {
    const place = [domainId, serverId, category].join();
    if (category && place === sought && read.data) return;
    setSought(place);
    start.mutate();
  });
  useEffect(() => {
    begin();
  }, [domainId, serverId, category]);
  return {
    data: start.isPending ? undefined : read.data,
    busy: start.isPending || read.data?.state === "searching",
    error: start.error ?? read.error,
    dataUpdatedAt: read.dataUpdatedAt,
    start: () => start.mutate(),
    stop: () => stop.mutate(),
  };
}
