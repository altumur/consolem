import type { TreeNode } from "../core/api/gen/contract.schemas";
import type { BranchRef } from "../core/units/queries";
import { refKey, type Branches } from "./branchReader";

interface RowBase {
  /** Место строки: один объект бывает в дереве не раз */
  key: string;
  level: number;
}
export interface NodeRow extends RowBase {
  type: "node";
  node: TreeNode;
  parentKey: string | null;
  expandable: boolean;
  open: boolean;
  /** Сколько внутри, если известно */
  count: number | undefined;
  /** Чем узел наполнен; у найденного — неизвестно */
  sections?: readonly Section[];
}
export interface MoreRow extends RowBase {
  type: "more";
  ref: BranchRef;
  /** asks — читать дальше только по щелчку */
  state: "ready" | "asks" | "busy" | "failed";
}
interface SkeletonRow extends RowBase {
  type: "skeleton";
}
interface NoteRow extends RowBase {
  type: "note";
  note: "domainOffline";
}
export type Row = NodeRow | MoreRow | SkeletonRow | NoteRow;

/** Часть содержимого узла: ветка сервера и, если надо, строка-группа над ней. */
export interface Section {
  ref: BranchRef;
  /** Группу делает консоль: пустой её нет на экране */
  group?: TreeNode;
}
export interface TreeShape {
  root: BranchRef;
  /** Что лежит внутри узла; layout — раскладка, из которой пришла его строка */
  sectionsOf: (node: TreeNode, layout: string) => Section[];
  /** Видна ли строка в срезе; parent null — верхний уровень */
  shows: (node: TreeNode, parent: TreeNode | null) => boolean;
  canOpen: (node: TreeNode) => boolean;
  /** Галочка узла берёт его содержимое, а не его самого */
  holds: (node: TreeNode) => boolean;
  /** Галочка родителя берёт и этот объект */
  takes: (node: TreeNode, parent: TreeNode) => boolean;
  noteOf: (node: TreeNode) => NoteRow["note"] | null;
  sortRoots: (nodes: TreeNode[]) => TreeNode[];
}
/** Объект на непрочитанной странице ветки: его строка стоит в конце прочитанного. По ключу ветки. */
export type Pinned = ReadonlyMap<string, TreeNode>;

const SKELETONS = 3;

/** Строки дерева сверху вниз и ветки, которые для них надо читать. */
export function buildRows(shape: TreeShape, branches: Branches, isOpen: (id: string) => boolean, pinned: Pinned) {
  const rows: Row[] = [];
  const wanted: BranchRef[] = [];

  function addBranch(ref: BranchRef, parent: TreeNode | null, parentKey: string | null, level: number) {
    wanted.push(ref);
    const branch = branches.get(refKey(ref));
    const at = `${parentKey ?? ""}/${refKey(ref)}`;
    if (!branch || branch.state === "loading") {
      for (let i = 0; i < SKELETONS; i++) rows.push({ type: "skeleton", key: `${at}~${i}`, level });
      return;
    }
    const nodes = parent ? branch.nodes : shape.sortRoots(branch.nodes);
    const pin = pinned.get(refKey(ref));
    for (const node of nodes) if (shape.shows(node, parent)) addNode(node, ref.layout, parentKey, level);
    const ahead = pin && branch.more && !nodes.some((n) => n.id === pin.id);
    if (ahead) addNode(pin, ref.layout, parentKey, level);
    if (branch.state === "failed" || branch.more) {
      // Строка объекта стоит рядом и держит окно здесь: сами мы прочитали бы ветку до его страницы
      const next = ahead ? "asks" : "ready";
      const state = branch.state === "failed" || branch.stuck ? "failed" : branch.busy ? "busy" : next;
      rows.push({ type: "more", key: `${at}~more`, level, ref, state });
    }
  }

  function addNode(node: TreeNode, layout: string, parentKey: string | null, level: number, only?: Section) {
    const key = `${parentKey ?? ""}/${node.id}`;
    const sections = only ? [only] : shape.canOpen(node) ? shape.sectionsOf(node, layout) : [];
    // Группы консоли бывают и там, где у сервера детей нет
    const expandable = sections.length > 1 || (sections.length === 1 && node.hasChildren);
    const open = expandable && isOpen(node.id);
    const count = branches.get(refKey(sections[0]?.ref ?? { layout, id: node.id }))?.count;
    rows.push({ type: "node", key, level, node, parentKey, expandable, open, count, sections });
    if (!open) return;
    const note = shape.noteOf(node);
    if (note) rows.push({ type: "note", key: `${key}~note`, level: level + 1, note });
    for (const { ref, group } of sections) {
      if (only || !group) {
        addBranch(ref, node, key, level + 1);
        continue;
      }
      const branch = branches.get(refKey(ref));
      const pin = pinned.get(refKey(ref));
      // Непрочитанная группа видна: пуста ли она, станет известно, когда её раскроют
      const filled =
        !branch || branch.more || branch.state === "failed" || branch.nodes.some((n) => shape.shows(n, group));
      if (filled || pin) addNode(group, ref.layout, key, level + 1, { ref });
    }
  }

  addBranch(shape.root, null, null, 0);
  return { rows, wanted };
}
