import { compareText } from "../core/i18n/compare";
import type { TreeNode, TreePathStep } from "../core/api/gen/contract.schemas";
import type { NodeRow } from "./rows";

interface Place {
  key: string;
  node: TreeNode;
  inside: Map<string, Place>;
}

/** Найденное — деревом: объект стоит на своём месте, путь к нему раскрыт. closed — ключи строк, которые свернули. */
export function foundRows(
  hits: readonly TreeNode[],
  chains: ReadonlyMap<string, TreePathStep[][]>,
  closed: ReadonlySet<string>,
  /** Прочитанные строки дерева по порядку: найденное стоит в том же */
  tree: ReadonlyMap<string, TreeNode> = new Map(),
): NodeRow[] {
  const byId = new Map(hits.map((h) => [h.id, h]));
  const root: Place = { key: "", node: step({ id: "", kind: "", name: "" }), inside: new Map() };
  for (const hit of hits) {
    const own = chains.get(hit.id) ?? [];
    // Места в раскладке нет — строка на верхнем уровне
    for (const chain of own.length ? own : [[hit]]) {
      let at = root;
      for (const s of chain) {
        let next = at.inside.get(s.id);
        if (!next) {
          next = { key: `${at.key}/${s.id}`, node: byId.get(s.id) ?? tree.get(s.id) ?? step(s), inside: new Map() };
          at.inside.set(s.id, next);
        }
        at = next;
      }
    }
  }
  const order = new Map([...tree.keys()].map((id, i) => [id, i]));
  const last = ({ node }: Place) => GROUPS.indexOf(node.kind);
  const sorted = ({ inside }: Place) =>
    [...inside.values()].sort(
      (a, b) => last(a) - last(b) || (order.get(a.node.id) ?? tree.size) - (order.get(b.node.id) ?? tree.size),
    );
  const rows: NodeRow[] = [];
  const add = (place: Place, parentKey: string | null, level: number) => {
    const { key, node, inside } = place;
    const expandable = inside.size > 0;
    const open = expandable && !closed.has(key);
    rows.push({ type: "node", key, level, node, parentKey, expandable, open, count: undefined });
    if (open) for (const child of sorted(place)) add(child, key, level + 1);
  };
  const top = [...root.inside.values()].sort((a, b) => compareText(a.node.name, b.node.name, true));
  for (const place of top) add(place, null, 0);
  return rows;
}

/** Найденное — списком с путями, в порядке сервера. */
export const flatRows = (hits: readonly TreeNode[], chains: ReadonlyMap<string, TreePathStep[][]>): NodeRow[] =>
  hits.map((node) => ({
    type: "node",
    key: `/${node.id}`,
    level: 0,
    node,
    parentKey: null,
    expandable: false,
    open: false,
    count: undefined,
    path: (chains.get(node.id)?.[0] ?? [])
      .slice(0, -1)
      .map((s) => s.name)
      .join(" / "),
  }));

/** Группы консоли: в конце домена, в этом порядке. */
const GROUPS = ["nofolder", "svcs"];
const step = ({ id, kind, name }: TreePathStep): TreeNode => ({
  id,
  kind,
  name,
  parentId: null,
  hasChildren: true,
  ...(GROUPS.includes(kind) && { group: true }),
});
