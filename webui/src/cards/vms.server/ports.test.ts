import { expect, test } from "vitest";
import { overlaps, rangeOf } from "./ports";

test("диапазон — size портов подряд", () => {
  expect(rangeOf(20111, 10)).toEqual({ from: 20111, to: 20120 });
  expect(rangeOf(20111, 0)).toBeNull();
  expect(rangeOf(20111, undefined)).toBeNull();
});
test("диапазоны пересекаются, если есть общий порт", () => {
  const a = rangeOf(20111, 10);
  expect(overlaps(a, rangeOf(20120, 5))).toBe(true);
  expect(overlaps(a, rangeOf(20121, 5))).toBe(false);
  expect(overlaps(a, null)).toBe(false);
});
