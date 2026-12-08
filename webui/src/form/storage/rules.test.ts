import { expect, test } from "vitest";
import type { Rule } from "../../core/api/gen/contract.schemas";
import { heldCopy } from "./rules";

const rule = (params: Record<string, unknown>) =>
  ({
    steps: [{ kind: "action", action: "replicateFrom", target: { include: [{ uid: "копии" }] }, params }],
  }) as unknown as Rule;

test("правило копирует удержанные записи своего хранилища", () => {
  expect(heldCopy(rule({ heldOnly: true, sourceId: "a", depthSec: 60 }), "a")).toEqual({ to: "копии", depthSec: 60 });
});
test("чужое хранилище и обычная репликация — не копии удержанных", () => {
  expect(heldCopy(rule({ heldOnly: true, sourceId: "b" }), "a")).toBeNull();
  expect(heldCopy(rule({ sourceId: "a" }), "a")).toBeNull();
});
