import type { TreeNode } from "../../core/api/gen/contract.schemas";
import type { Item } from "../contents/items";

// Что настраивают только по одному: общих полей у них нет даже между собой
const SOLO = {
  "vms.server/1": "server",
  "core.domain/1": "domain",
  "core.folder/1": "folder",
  "vms.archive/1": "archive",
  "vms.volume/1": "volume",
} as const;
export type SoloKind = (typeof SOLO)[keyof typeof SOLO];

export function soloOf({ implements: profiles }: Pick<TreeNode, "implements">): SoloKind | null {
  const found = profiles?.find((p): p is keyof typeof SOLO => p in SOLO);
  return found ? SOLO[found] : null;
}
/** Сначала те, кого настраивают по одному, затем остальные. */
export function splitSolo(items: readonly Item[]): [Item[], Item[]] {
  return [items.filter((i) => soloOf(i.node)), items.filter((i) => !soloOf(i.node))];
}
export function countKinds(items: readonly Item[]): { item: Item; n: number }[] {
  const counts = new Map<string, { item: Item; n: number }>();
  for (const item of items) counts.set(item.kind, { item, n: (counts.get(item.kind)?.n ?? 0) + 1 });
  return [...counts.values()].sort((a, b) => b.n - a.n);
}
/** «сервер (2), папка (1)» */
export const soloText = (items: readonly Item[]) =>
  countKinds(items)
    .map(({ item, n }) => `${item.kindName.toLocaleLowerCase()} (${n})`)
    .join(", ");
