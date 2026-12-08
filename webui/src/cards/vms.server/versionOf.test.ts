import { expect, test } from "vitest";
import { compareVersions } from "./versionOf";

test("версии сравниваются числами, а не строками", () => {
  expect(compareVersions("3.0.0.9", "3.0.0.42")).toBeLessThan(0);
  expect(compareVersions("3.75.3", "3.74")).toBeGreaterThan(0);
});
test("хвост после пробела и нули в конце не в счёт", () => {
  expect(compareVersions("3.0 x64", "3.0.0")).toBe(0);
});
