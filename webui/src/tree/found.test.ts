import { expect, test } from "vitest";
import type { TreeNode } from "../core/api/gen/contract.schemas";
import { foundRows } from "./found";

const hit = (id: string): TreeNode => ({ id, kind: "cam", name: id, parentId: null, hasChildren: false });
const at = (...ids: string[]) => ids.map((id) => ({ id, kind: "x", name: id }));
const show = (rows: ReturnType<typeof foundRows>) => rows.map((r) => "-".repeat(r.level) + r.node.name);

test("найденное стоит на своих местах, общий путь — один раз", () => {
  const chains = new Map([
    ["a", [at("d", "f", "a")]],
    ["b", [at("d", "f", "b"), at("d", "g", "b")]],
  ]);
  expect(show(foundRows([hit("a"), hit("b"), hit("c")], chains, new Set()))).toEqual([
    "c",
    "d",
    "-f",
    "--a",
    "--b",
    "-g",
    "--b",
  ]);
  expect(show(foundRows([hit("a"), hit("b")], chains, new Set(["/d/f"])))).toEqual(["d", "-f", "-g", "--b"]);
});

test("найденный внутри найденного не теряется", () => {
  const chains = new Map([
    ["a", [at("d", "a")]],
    ["b", [at("d", "a", "b")]],
  ]);
  expect(show(foundRows([hit("a"), hit("b")], chains, new Set()))).toEqual(["d", "-a", "--b"]);
});

test("группы консоли — в конце домена: «Без папки», за ней «Службы»", () => {
  const group = (kind: string, id: string) => [...at("d"), { id: `${kind}:d`, kind, name: kind }, ...at(id)];
  const chains = new Map([
    ["s", [group("svcs", "s")]],
    ["n", [group("nofolder", "n")]],
    ["a", [at("d", "f", "a")]],
  ]);
  expect(show(foundRows(["s", "n", "a"].map(hit), chains, new Set()))).toEqual([
    "d",
    "-f",
    "--a",
    "-nofolder",
    "--n",
    "-svcs",
    "--s",
  ]);
});
