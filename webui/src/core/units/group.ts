/** Группа дерева, у которой есть своя страница: «Без папки» и «Нераспределённые серверы» домена, видеокарта сервера. */
export interface GroupPlace {
  group: "nofolder" | "unalloc" | "gpu";
  /** Чья группа: домена, а видеокарта — сервера */
  ownerId: string;
}
export function groupPlace(id: string): GroupPlace | null {
  const [, group, ownerId] = /^(nofolder|unalloc|gpu):(.+)$/.exec(id) ?? [];
  return ownerId && (group === "nofolder" || group === "unalloc" || group === "gpu") ? { group, ownerId } : null;
}
export const gpuId = (serverId: string) => `gpu:${serverId}`;
export const unallocId = (domainId: string) => `unalloc:${domainId}`;
