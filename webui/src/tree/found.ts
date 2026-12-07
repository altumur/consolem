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
          next = { key: `${at.key}/${s.id}`, node: byId.get(s.id) ?? step(s), inside: new Map() };
          at.inside.set(s.id, next);
        }
        at = next;
      }
    }
  }
  const rows: NodeRow[] = [];
  const add = ({ key, node, inside }: Place, parentKey: string | null, level: number) => {
    const expandable = inside.size > 0;
    const open = expandable && !closed.has(key);
    rows.push({ type: "node", key, level, node, parentKey, expandable, open, count: undefined });
    if (open) for (const child of inside.values()) add(child, key, level + 1);
  };
  for (const place of root.inside.values()) add(place, null, 0);
  return rows;
}

const step = ({ id, kind, name }: TreePathStep): TreeNode => ({ id, kind, name, parentId: null, hasChildren: true });
