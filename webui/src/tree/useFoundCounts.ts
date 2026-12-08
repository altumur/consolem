import { useQuery } from "@tanstack/react-query";
import { listUnits } from "../core/api/gen/contract";
import { useDomainChoice } from "../core/domain/domain";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { searchKinds, useTreeFilter } from "./filter";

const PAGE = 100;
const PAGES = 5;

/** Сколько нашёл поиск в каждом срезе; null — не ищут или ещё ищем. */
export function useFoundCounts() {
  const system = useSystem();
  const domainId = useDomainChoice();
  const q = useTreeFilter((s) => s.q);
  const exactNumber = useTreeFilter((s) => s.exactNumber);
  const { data } = useQuery({
    queryKey: ["units", "foundCounts", domainId, q, exactNumber],
    enabled: q !== "",
    queryFn: async () => {
      const kinds: string[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < PAGES; i++) {
        const page = await listUnits({
          kind: searchKinds(system.kinds, "all").join(","),
          q,
          limit: PAGE,
          ...(exactNumber && { fields: "short" }),
          ...(domainId !== null && { domainId }),
          ...(cursor !== undefined && { cursor }),
        });
        kinds.push(...page.items.map((u) => u.kind));
        cursor = page.nextCursor;
        if (cursor === undefined) break;
      }
      return { kinds, more: cursor !== undefined };
    },
  });
  if (q === "" || !data) return null;
  return (slice: string) => {
    const own = new Set(searchKinds(system.kinds, slice));
    const n = data.kinds.filter((k) => own.has(k) && (slice !== "srv" || isOf(system, k, "vms.server/1"))).length;
    return { n, more: data.more };
  };
}
