import { useInfiniteQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { getTreePaths, listUnits } from "../core/api/gen/contract";
import type { TreeNode, TreePathStep } from "../core/api/gen/contract.schemas";
import { useDomainChoice } from "../core/domain/domain";
import { useSystem } from "../core/kinds/SystemProvider";
import { layoutOf } from "../core/kinds/system";
import { unitNode } from "../core/units/queries";
import { searchKinds, useTreeFilter } from "./filter";
import { foundRows } from "./found";
import type { useTreeView } from "./useTree";

const PAGE = 100;
interface Page {
  nodes: TreeNode[];
  chains: [string, TreePathStep[][]][];
  next: string | null;
}

/** Найденное в срезе. null — дерево не сужено. */
export function useFound({ slice, group }: ReturnType<typeof useTreeView>) {
  const { kinds, can } = useSystem();
  const domainId = useDomainChoice();
  const filter = useTreeFilter((s) => s);
  const { q, exactNumber, status } = filter;
  const on = q !== "" || status !== null;
  const layout = layoutOf(slice, group);
  const found = useInfiniteQuery({
    queryKey: ["units", "found", slice, layout, domainId, filter],
    enabled: on,
    staleTime: 0,
    initialPageParam: null as string | null,
    getNextPageParam: (page: Page) => page.next,
    // Пока ищется новый текст, на месте прежнее найденное
    placeholderData: (before) => before,
    queryFn: async ({ pageParam }): Promise<Page> => {
      const kind = searchKinds(kinds, slice).join(",");
      if (!kind) return { nodes: [], chains: [], next: null };
      const read = (cursor: string | null) =>
        listUnits({
          kind,
          limit: PAGE,
          ...(q && { q }),
          ...(exactNumber && { fields: "short" }),
          ...(status && { status }),
          ...(domainId !== null && { domainId }),
          ...(cursor !== null && { cursor }),
        });
      let page = await read(pageParam);
      while (!page.items.length && page.nextCursor) page = await read(page.nextCursor);
      const ids = page.items.map((u) => u.uid).join(",");
      const paths = ids && can("getTreePaths") ? (await getTreePaths({ layout, ids })).items : [];
      return {
        nodes: page.items.map((u) => {
          const profiles = kinds.get(u.kind)?.implements;
          return { ...unitNode(u), ...(profiles && { implements: profiles }) };
        }),
        chains: paths.map(({ id, chains }): [string, TreePathStep[][]] => [id, chains]),
        next: page.nextCursor ?? null,
      };
    },
  });
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const fold = useCallback((key: string, open: boolean) => {
    setClosed((was) => {
      const next = new Set(was);
      if (open) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const pages = found.data?.pages;
  const { hits, rows } = useMemo(() => {
    const nodes = pages?.flatMap((p) => p.nodes) ?? [];
    const chains = new Map(pages?.flatMap((p) => p.chains));
    return { hits: new Set(nodes.map((n) => n.id)), rows: foundRows(nodes, chains, closed) };
  }, [pages, closed]);
  return on ? { rows, hits, fold, found } : null;
}
