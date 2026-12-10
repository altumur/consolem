import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { UnitKind } from "../../core/api/gen/contract.schemas";
import { paramsFit } from "../../form/rules/fit";
import { recordWhile } from "./catalog";

const demo = JSON.parse(readFileSync(new URL("../../../../api/fixtures/demo.json", import.meta.url), "utf8")) as {
  kinds: UnitKind[];
};
const kinds = new Map(demo.kinds.map((k) => [k.kind, k]));
// Камера, как у NGP: record только на минуты, без afterSec (запрос ngp 191729Z)
const ngp = new Map<string, UnitKind>([
  [
    "camera",
    {
      ...(kinds.get("camera") as UnitKind),
      actions: (kinds.get("camera")?.actions ?? [])
        .filter((a) => a.id === "record")
        .map((a) => ({
          ...a,
          params: {
            type: "object",
            additionalProperties: false,
            properties: { duration: { type: "string", enum: ["min"] }, minutes: { type: "integer" } },
          },
        })),
    },
  ],
]);

describe("Параметры шага по схеме команды", () => {
  it("набор demo принимает параметры шаблонов правил", () => {
    const steps: [string, Record<string, unknown>][] = [
      ["output", { state: true, pulseMs: 1000 }],
      ["record", { duration: "min", minutes: 10 }],
      ["record", { duration: "event", afterSec: 10 }],
      ["alarm", { priority: "high" }],
      ["replicate", { period: "offline" }],
      ["replicate", { period: "event", beforeSec: 10, afterSec: 30 }],
      ["replicate", { period: "whole" }],
      ["replicateFrom", { heldOnly: true, depthSec: 600 }],
    ];
    expect(steps.filter(([a, p]) => !paramsFit(kinds, a, p))).toEqual([]);
  });
  it("поле вне схемы и значение вне enum не подходят; запись — на минуты", () => {
    expect(paramsFit(ngp, "record", { duration: "event" })).toBe(false);
    expect(paramsFit(ngp, "record", { duration: "min", afterSec: 10 })).toBe(false);
    expect(paramsFit(ngp, "record", { duration: "min", minutes: 10 })).toBe(true);
    expect(paramsFit(ngp, "detect", {})).toBe(false);
    expect(recordWhile(ngp, 10)).toEqual({ duration: "min", minutes: 10 });
    expect(recordWhile(kinds, 10)).toEqual({ duration: "event", afterSec: 10 });
  });
});
