/** Группа дерева, у которой есть своя страница: «Без папки» и «Нераспределённые серверы» домена. */
export interface GroupPlace {
  group: "nofolder" | "unalloc";
  domainId: string;
}
export function groupPlace(id: string): GroupPlace | null {
  const [, group, domainId] = /^(nofolder|unalloc):(.+)$/.exec(id) ?? [];
  return domainId && (group === "nofolder" || group === "unalloc") ? { group, domainId } : null;
}
export const unallocId = (domainId: string) => `unalloc:${domainId}`;
