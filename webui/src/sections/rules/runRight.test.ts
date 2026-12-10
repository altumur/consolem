import { describe, expect, it } from "vitest";
import type { RoleRow } from "../../core/api/gen/contract.schemas";
import { mayRun } from "./runRight";

const role = (id: string, macro: string, unr = false) =>
  ({ id, global: { unr }, kindAccess: { macro }, objectAccessCount: 0 }) as unknown as RoleRow;

describe("право запускать правило вручную", () => {
  it("умолчание роли, исключение сильнее умолчания, администратор — всегда", () => {
    expect(mayRun([role("a", "FULL")], {})).toBe(true);
    expect(mayRun([role("a", "FORBID")], {})).toBe(false);
    expect(mayRun([role("a", "FORBID")], { a: "FULL" })).toBe(true);
    expect(mayRun([role("a", "FULL")], { a: "FORBID" })).toBe(false);
    expect(mayRun([role("a", "FORBID", true)], {})).toBe(true);
  });
  it("хватает одной роли", () => {
    expect(mayRun([role("a", "FULL"), role("b", "FORBID")], { a: "FORBID" })).toBe(false);
    expect(mayRun([role("a", "FORBID"), role("b", "FULL")], {})).toBe(true);
    expect(mayRun([], {})).toBe(false);
  });
});
