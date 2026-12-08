import { expect, test } from "vitest";
import { rebase } from "./rebase";

interface Item {
  a: number;
  b: number[];
  c?: string;
}
test("своё поле остаётся, чужое приходит", () => {
  expect(rebase<Item>({ a: 1, b: [1] }, { a: 2, b: [1] }, { a: 1, b: [1, 2] })).toEqual({ a: 2, b: [1, 2] });
});
test("одно поле у обоих — своё", () => {
  expect(rebase<Item>({ a: 1, b: [] }, { a: 2, b: [] }, { a: 3, b: [] }).a).toBe(2);
});
test("необязательное поле: своё снято, чужое добавлено", () => {
  expect(rebase<Item>({ a: 1, b: [], c: "x" }, { a: 1, b: [] }, { a: 1, b: [], c: "y" })).toEqual({ a: 1, b: [] });
  expect(rebase<Item>({ a: 1, b: [] }, { a: 1, b: [] }, { a: 1, b: [], c: "y" }).c).toBe("y");
});
