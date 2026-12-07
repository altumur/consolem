import { expect, test } from "vitest";
import { restOf, type Feature } from "./rest";

const feature = (total: number | null, ...domains: [string, number, number | null][]): Feature => ({
  code: "cameras",
  used: domains.reduce((s, d) => s + d[1], 0),
  total,
  domains: domains.map(([domainId, used, limit]) => ({ domainId, used, limit })),
});

test("свободное — меньшее из остатка ключа и остатка лимита", () => {
  expect(restOf(feature(10, ["a", 3, null], ["b", 2, null]), "a")).toEqual({ type: "free", n: 5 });
  expect(restOf(feature(10, ["a", 3, 4], ["b", 2, null]), "a")).toEqual({ type: "free", n: 1 });
});
test("ключ без предела: предел — свой лимит, без него предела нет", () => {
  expect(restOf(feature(null, ["a", 3, 4]), "a")).toEqual({ type: "free", n: 1 });
  expect(restOf(feature(null, ["a", 3, null]), "a")).toEqual({ type: "free", n: null });
});
test("домен сверх лимита и ключ, которого не хватает, — разные беды", () => {
  expect(restOf(feature(10, ["a", 5, 4]), "a")).toEqual({ type: "overLimit", n: 1 });
  expect(restOf(feature(4, ["a", 3, null], ["b", 3, null]), "a")).toEqual({ type: "lack", n: 2 });
});
test("домен ещё ничего не занял", () => {
  expect(restOf(feature(4, ["b", 3, null]), "a")).toEqual({ type: "free", n: 1 });
});
