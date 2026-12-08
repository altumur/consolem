import type { TreeNode } from "../core/api/gen/contract.schemas";
import { readBranch, type BranchRef } from "../core/units/queries";
import type { NodeRow, Row, Section, TreeShape } from "./rows";
import { canPick, markOf, rowsInside, type Mark } from "./marks";

type Read = typeof readBranch;

/** Объекты внутри узла: папки и серверы раскрыты, начинка устройств не берётся. Не больше max. */
export async function readInside(
  shape: TreeShape,
  node: TreeNode | null,
  sections: readonly Section[],
  max: number,
  read: Read = readBranch,
): Promise<string[]> {
  const out = new Set<string>();
  async function walk(parent: TreeNode | null, all: readonly Section[]) {
    const mixed = all.some(({ ref }) => ref.layout !== "archives");
    for (const { ref, group, only } of all) {
      if (out.size > max) return;
      // Службы и хранилища сервера — не устройства: их отмечают отдельно
      if (group?.kind === "svcs" || (parent && mixed && ref.layout === "archives")) continue;
      await branch(group ?? parent, ref, only);
    }
  }
  async function branch(parent: TreeNode | null, ref: BranchRef, only: Section["only"]) {
    let cursor: string | null = null;
    do {
      const page: Awaited<ReturnType<Read>> = await read(ref, cursor);
      for (const child of page.items.filter((n) => only?.(n) !== false && shape.shows(n, parent))) {
        if (out.size > max) return;
        if (shape.holds(child)) await walk(child, shape.canOpen(child) ? shape.sectionsOf(child, ref.layout) : []);
        else if (!parent || shape.takes(child, parent)) out.add(child.id);
      }
      cursor = page.nextCursor ?? null;
    } while (cursor !== null);
  }
  await walk(node, sections);
  return [...out];
}

/** Что отмечено в строке: объект сам или содержимое папки, сервера, группы. */
export function rowMark(
  rows: readonly Row[],
  row: NodeRow,
  shape: TreeShape,
  ids: ReadonlySet<string>,
  inside: ReadonlyMap<string, readonly string[]>,
  /** Узлы, под которыми стоит отмеченное: и там, где ветка не прочитана */
  above: ReadonlySet<string>,
): Mark {
  if (!ids.size) return "off";
  const me = ids.has(row.node.id);
  if (!shape.holds(row.node)) return me ? "on" : "off";
  const own = inside.get(row.node.id) ?? pickable(rows, row, shape);
  const mark = markOf(own, ids);
  if (me) return mark === "on" || !own.length ? "on" : "part";
  return mark === "off" && above.has(row.node.id) ? "part" : mark;
}
/** Устройства в прочитанном под строкой. */
export function pickable(rows: readonly Row[], row: NodeRow, shape: TreeShape): string[] {
  const below = rowsInside(rows, row).filter(canPick);
  const byKey = new Map(rows.filter((r): r is NodeRow => r.type === "node").map((r) => [r.key, r.node]));
  return [
    ...new Set(
      below.flatMap(({ node, parentKey }) => {
        const parent = byKey.get(parentKey ?? "");
        return !shape.holds(node) && parent && shape.holds(parent) && shape.takes(node, parent) ? [node.id] : [];
      }),
    ),
  ];
}
