import { compareText } from "../../core/i18n/compare";
import type { TreeNode } from "../../core/api/gen/contract.schemas";
import { matches } from "../../ui/pages";
import { nodeStatus } from "../nodeStatus";

export type State = "license" | "off" | "nosignal" | "run";
export const DIMS = ["kind", "server", "vendor", "model", "state", "record"] as const;
export type Dim = (typeof DIMS)[number];
export type Filter = Partial<Record<Dim, string>>;

/** По чему отбирают строку. */
export type Faceted = Readonly<Record<Dim, string>>;
/** Строка таблицы объектов. */
export interface Item extends Record<Dim, string> {
  node: TreeNode;
  /** Ячейки, которых нет в самом объекте */
  facts?: Readonly<Record<string, string>>;
  /** Папка: стоит сверху, отбирается и выгружается отдельно от устройств */
  folder: boolean;
  /** Папка, где объект нашли */
  at: string | null;
  ip: string;
  kindName: string;
}
export type Column = "name" | "kindName" | "ip" | "server" | "model" | "state";

interface Names {
  kind: (node: TreeNode) => string;
  server: (uid: string) => string;
}
export function itemOf(node: TreeNode, folder: boolean, at: string | null, names: Names): Item {
  const brief = node.unit?.brief ?? {};
  const value = (key: string) => {
    const v = brief[key];
    return typeof v === "string" ? v : "";
  };
  return {
    node,
    folder,
    at,
    kind: node.kind,
    kindName: names.kind(node),
    ip: value("ip"),
    server: names.server(value("serverId")),
    vendor: value("vendor"),
    model: value("model"),
    state: folder ? "" : stateOf(node),
    record: "",
  };
}
function stateOf(node: TreeNode): State {
  const { off, mark } = nodeStatus(node);
  return mark === "license"
    ? "license"
    : off
      ? "off"
      : mark || node.unit?.status?.link === "offline"
        ? "nosignal"
        : "run";
}
export const modelOf = ({ vendor, model }: Item) => [vendor, model].filter(Boolean).join(" ");

export const search = (items: readonly Item[], q: string) =>
  items.filter((i) => matches(q, i.node.name, i.ip, i.kindName, modelOf(i), i.server));

export const filterItems = <T extends Faceted>(items: readonly T[], filter: Filter, skip?: Dim) =>
  items.filter((i) => DIMS.every((d) => d === skip || !filter[d] || i[d] === filter[d]));

/** Значения для отбора. Строки нет, если выбирать не из чего: значение одно или у каждого объекта своё (кроме single). */
export function facets(items: readonly Faceted[], filter: Filter, single = false) {
  return DIMS.flatMap((dim) => {
    const counts = new Map<string, number>();
    for (const i of filterItems(items, filter, dim)) if (i[dim]) counts.set(i[dim], (counts.get(i[dim]) ?? 0) + 1);
    const values = [...counts]
      .map(([value, n]) => ({ value, n }))
      .sort((a, b) => b.n - a.n || compareText(a.value, b.value, true));
    const useful = values.length > 1 && (single || values.some((v) => v.n > 1));
    return useful || filter[dim] ? [{ dim, values }] : [];
  });
}

/** Папки сверху, остальное — по столбцу. */
export function sortItems(items: readonly Item[], by: Column, back: boolean): Item[] {
  const value = (i: Item) => (by === "name" ? i.node.name : by === "model" ? modelOf(i) : i[by]);
  return items.toSorted(
    (a, b) =>
      Number(b.folder) - Number(a.folder) ||
      Number(a.node.group === true) - Number(b.node.group === true) ||
      compareText(value(a), value(b), true) * (back ? -1 : 1),
  );
}
