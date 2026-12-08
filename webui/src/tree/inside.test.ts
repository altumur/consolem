import { expect, test } from "vitest";
import type { TreeNode } from "../core/api/gen/contract.schemas";
import { readInside } from "./inside";
import type { TreeShape } from "./rows";
import { marked, markOf } from "./marks";

const node = (id: string) => ({ id, kind: id[0] ?? "", name: id, parentId: null, hasChildren: true }) as TreeNode;
const shape: TreeShape = {
  root: { layout: "l", id: null },
  sectionsOf: (n, layout) => [{ ref: { layout, id: n.id } }],
  shows: (n) => n.id !== "hidden",
  canOpen: () => true,
  // f — папка, r — регистратор с камерами c
  holds: (n) => n.kind === "f" || n.kind === "r",
  takes: (n, parent) => parent.kind !== "r" || n.kind === "c",
  noteOf: () => null,
  sort: (x) => x,
  hollow: () => false,
  tail: null,
};
const tree: Record<string, string[][]> = {
  f1: [
    ["c1", "f2"],
    ["hidden", "c2"],
  ],
  f2: [["c1", "r1"]],
  r1: [["c3", "x1"]],
  c1: [["m1"]],
};
const read = ({ id }: { id: string | null }, cursor: string | null) => {
  const page = Number(cursor ?? 0);
  const pages = tree[id ?? ""] ?? [];
  const next = page + 1 < pages.length ? { nextCursor: String(page + 1) } : {};
  return Promise.resolve({ items: (pages[page] ?? []).map(node), ...next });
};

test("галочка папки берёт устройства всех вложенных, без начинки", async () => {
  const f1 = node("f1");
  const sections = shape.sectionsOf(f1, "l");
  expect(await readInside(shape, f1, sections, 100, read)).toEqual(["c1", "c3", "c2"]);
  expect((await readInside(shape, f1, sections, 1, read)).length).toBe(2);
});

test("отмечают не больше предела", () => {
  expect(marked(new Set(["a"]), ["b", "c"], true, 2)).toEqual({ ids: new Set(["a", "b"]), over: true });
  expect(marked(new Set(["a", "b"]), ["b"], false, 2)).toEqual({ ids: new Set(["a"]), over: false });
  expect(markOf(["a", "b"], new Set(["a"]))).toBe("part");
  expect(markOf([], new Set(["a"]))).toBe("off");
});
