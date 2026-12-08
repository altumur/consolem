import { expect, test } from "vitest";
import { clashOf, functionsOf, ownClash, type Action } from "./bindings";

const A: Action = { id: "a", function: "live", label: "A" };
const B: Action = { id: "b", function: "live", label: "B" };
const C: Action = { id: "c", function: "archive", label: "C" };
const G: Action = { id: "g", function: "global", label: "G" };
const ALL = [G, A, B, C];

test("в одной функции кнопка одна", () => {
  expect(clashOf(A, ALL, { a: "K1", b: "K1" })).toEqual({ reason: "duplicate", button: "K1", other: "b" });
  expect(clashOf(A, ALL, { a: "K1", c: "K1" })).toBeNull();
});

test("кнопка общей функции не стоит в другой", () => {
  expect(clashOf(C, ALL, { c: "K1", g: "K1" })?.reason).toBe("globalButton");
  expect(clashOf(G, ALL, { c: "K1", g: "K1" })?.other).toBe("c");
});

test("помеха — у того действия, что правили", () => {
  const now = { a: "K1", b: "K1" };
  expect(ownClash(A, ALL, now, "a")).not.toBeNull();
  expect(ownClash(B, ALL, now, "a")).toBeNull();
  expect([A, B].filter((x) => ownClash(x, ALL, now, null))).toHaveLength(1);
});

test("незнакомая функция — в конце", () => {
  expect(functionsOf([{ ...A, function: "x" }, C, G])).toEqual(["global", "archive", "x"]);
});
