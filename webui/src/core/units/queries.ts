import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { getTreeChildren, getUnit } from "../api/gen/contract";

export const unitKey = (uid: string) => ["unit", uid] as const;
/** Объект целиком: открытая карточка. */
export const unitQuery = (uid: string) => queryOptions({ queryKey: unitKey(uid), queryFn: () => getUnit(uid) });

export const branchKey = (layout: string, parentId: string | null) => ["tree", layout, parentId] as const;
const BRANCH_PAGE = 200;
/** Дети узла дерева, страницами. parentId null — верхний уровень. */
export const branchQuery = (layout: string, parentId: string | null) =>
  infiniteQueryOptions({
    queryKey: branchKey(layout, parentId),
    queryFn: ({ pageParam }) =>
      getTreeChildren({
        layout,
        limit: BRANCH_PAGE,
        ...(parentId !== null && { parentId }),
        ...(pageParam !== null && { cursor: pageParam }),
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? null,
  });
