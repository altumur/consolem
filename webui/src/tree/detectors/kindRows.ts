import { compareText } from "../../core/i18n/compare";
import type { TreeNode } from "../../core/api/gen/contract.schemas";
import { unitNode, type BranchRef } from "../../core/units/queries";
import { refKey, type Branches } from "../branchReader";
import type { Row } from "../rows";
import type { DetectorRow } from "./rows";

const PREFIX = "detk:";
const ALL = `${PREFIX}*`;
export const kindRowId = (kind: string | null) => (kind === null ? ALL : PREFIX + kind);
/** Какой вид выбирает строка; undefined — это не строка вида. */
export function kindOfRow(id: string): string | null | undefined {
  if (!id.startsWith(PREFIX)) return undefined;
  return id === ALL ? null : id.slice(PREFIX.length);
}

/** Дерево «Детекторы» без папок: «Все детекторы», виды, под видом — детекторы по камерам. */
export function kindRows(
  list: readonly DetectorRow[],
  kindOf: (row: DetectorRow) => string,
  allName: string,
  branches: Branches,
  isOpen: (id: string) => boolean,
  open: string | null,
) {
  const rows: Row[] = [];
  const wanted: BranchRef[] = [];
  const group = (id: string, name: string, hasChildren: boolean): TreeNode => ({
    id,
    kind: id === ALL ? "detall" : "detkind",
    name,
    parentId: null,
    hasChildren,
    group: true,
  });
  const add = (node: TreeNode, count: number | undefined, at: boolean) =>
    rows.push({
      type: "node",
      key: `/${node.id}`,
      level: 0,
      node,
      parentKey: null,
      expandable: node.hasChildren,
      open: at,
      count,
    });
  if (list.length) add(group(ALL, allName, false), list.length, false);
  const kinds = new Map<string, DetectorRow[]>();
  for (const row of list) kinds.set(kindOf(row), [...(kinds.get(kindOf(row)) ?? []), row]);
  const compare = (a: string, b: string) => compareText(a, b, true);
  for (const [kind, own] of [...kinds].sort(([a], [b]) => compareText(a, b))) {
    const id = PREFIX + kind;
    const unfolded = isOpen(id) || own.some((r) => r.unit.uid === open);
    add(group(id, kind, true), own.length, unfolded);
    if (!unfolded) continue;
    const camera = ({ owner, onServer }: DetectorRow) => (onServer ? "" : (owner?.name ?? ""));
    const sorted = own.toSorted((a, b) => compare(camera(a), camera(b)) || compare(a.unit.name, b.unit.name));
    for (const row of sorted) {
      const { unit, owner, onServer } = row;
      const key = `/${id}/${unit.uid}`;
      const ref = { layout: "folders", id: unit.uid };
      const expandable = unit.hasChildren === true && !onServer;
      const at = expandable && isOpen(unit.uid);
      const many = own.filter((r) => r.owner === owner).length > 1;
      // Камера — главное; имя детектора нужно, когда камера повторяется
      const label = onServer
        ? { icon: "server", name: unit.name, also: owner?.name }
        : { icon: "camera", name: owner?.name ?? unit.name, ...(owner && many && { also: unit.name }) };
      const tip = [owner?.name, unit.name].filter(Boolean).join(" · ");
      rows.push({
        type: "node",
        key,
        level: 1,
        node: { ...unitNode(unit) },
        parentKey: `/${id}`,
        expandable,
        open: at,
        count: branches.get(refKey(ref))?.count,
        label: { ...label, tip },
      });
      if (!at) continue;
      wanted.push(ref);
      for (const node of branches.get(refKey(ref))?.nodes ?? [])
        rows.push({
          type: "node",
          key: `${key}/${node.id}`,
          level: 2,
          node,
          parentKey: key,
          expandable: false,
          open: false,
          count: undefined,
        });
    }
  }
  return { rows, wanted };
}
