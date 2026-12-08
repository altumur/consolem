import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { getTreeChildren, getUnit, listUnits } from "../api/gen/contract";
import type { GetTreeChildren200, ListUnitsParams, TreeNode, Unit } from "../api/gen/contract.schemas";

export const unitKey = (uid: string) => ["unit", uid] as const;
/** Объект целиком: открытая карточка. */
export const unitQuery = (uid: string) => queryOptions({ queryKey: unitKey(uid), queryFn: () => getUnit(uid) });

/** Объекты под объектом, все виды. */
export const childrenKey = (uid: string) => ["unit", uid, "children"] as const;
export const childrenQuery = (uid: string) =>
  queryOptions({
    queryKey: childrenKey(uid),
    queryFn: ({ client }) =>
      allPages(async (page) => {
        const read = await listUnits({ parentId: uid, limit: 1000, ...page });
        // Каждый — ещё и сам по себе: поток событий обновляет объекты по одному
        for (const u of read.items) client.setQueryData(unitKey(u.uid), u);
        return read;
      }),
  });

/** Список целиком: все страницы подряд. */
export async function allPages<T>(read: (page: { cursor?: string }) => Promise<{ items: T[]; nextCursor?: string }>) {
  const out: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await read(cursor === undefined ? {} : { cursor });
    out.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor !== undefined);
  return out;
}

/** Ветка дерева: дети узла id в раскладке; id null — верхний уровень. */
export interface BranchRef {
  layout: string;
  id: string | null;
  /** Группа, которой на сервере нет: её объекты — отбором GET /units */
  units?: ListUnitsParams;
}
export const branchKey = (layout: string, id: string | null) => ["tree", layout, id] as const;
const BRANCH_PAGE = 200;

/** Страница ветки. */
export async function readBranch({ layout, id, units }: BranchRef, cursor: string | null): Promise<GetTreeChildren200> {
  const page = { limit: BRANCH_PAGE, ...(cursor !== null && { cursor }) };
  if (!units) return getTreeChildren({ layout, ...page, ...(id !== null && { parentId: id }) });
  const { items, nextCursor, unavailable } = await listUnits({ ...units, ...page });
  return { items: items.map(unitNode), ...(nextCursor && { nextCursor }), ...(unavailable && { unavailable }) };
}

/** Ветка страницами. Пустая страница с живым nextCursor законна: читаем дальше. */
export const branchQuery = (ref: BranchRef) =>
  infiniteQueryOptions({
    queryKey: branchKey(ref.layout, ref.id),
    queryFn: async ({ pageParam }) => {
      let page = await readBranch(ref, pageParam);
      while (!page.items.length && page.nextCursor) page = await readBranch(ref, page.nextCursor);
      return page;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? null,
  });

export function unitNode({
  uid,
  kind,
  name,
  parentId,
  domainId,
  version,
  status,
  properties,
  hasChildren,
}: Unit): TreeNode {
  return {
    id: uid,
    kind,
    name,
    parentId,
    hasChildren: hasChildren ?? false,
    unit: {
      uid,
      kind,
      name,
      parentId,
      version,
      brief: properties,
      ...(domainId !== undefined && { domainId }),
      ...(status?.link && { status: { link: status.link, observed: observedBrief(status.observed) } }),
    },
  };
}

/** Что из наблюдаемого несёт строка дерева. */
export function observedBrief(observed: unknown) {
  const { fault, licenseExceeded } = (observed ?? {}) as { fault?: string; licenseExceeded?: true };
  return { ...(fault && { fault }), ...(licenseExceeded && { licenseExceeded }) };
}
