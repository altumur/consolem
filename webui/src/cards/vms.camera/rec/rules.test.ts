import { expect, test } from "vitest";
import type { Rule, RuleTarget } from "../../../core/api/gen/contract.schemas";
import { recordAction, recordsMotion } from "./rules";

const target = (uids: string[], more: Partial<RuleTarget> = {}): RuleTarget => ({
  include: uids.map((uid) => ({ uid })),
  exclude: [],
  gone: [],
  fromEvent: false,
  ...more,
});
const rule = (on: RuleTarget, action: string, to: RuleTarget, more: Partial<Rule> = {}) =>
  ({
    enabled: true,
    logOnly: false,
    start: "event",
    triggers: [{ source: "unit", event: "motion", target: on, match: {} }],
    steps: [{ type: "unitAction", action, target: to, params: {} }],
    ...more,
  }) as unknown as Rule;
const places = new Set(["cam", "folder"]);

test("правило пишет камеру: прямо, по папке, по событию на ней", () => {
  expect(recordAction(rule(target(["x"]), "record", target(["cam"])), "cam", places)).toBe("record");
  expect(recordAction(rule(target(["x"]), "replicate", target(["folder"])), "cam", places)).toBe("replicate");
  const source = target([], { fromEvent: true });
  expect(recordAction(rule(target(["folder"]), "record", source), "cam", places)).toBe("record");
  expect(recordAction(rule(target(["x"]), "record", source), "cam", places)).toBeNull();
  expect(
    recordAction(rule(target(["x"]), "record", target(["folder"], { exclude: ["cam"] })), "cam", places),
  ).toBeNull();
});

test("действие внутри вопроса", () => {
  const action = { type: "unitAction", action: "record", target: target(["cam"]), params: {} };
  const steps = [{ control: "ask", yes: [{ control: "check", yes: [], no: [action] }], no: [] }];
  const asks = rule(target(["x"]), "", target([]), { steps: steps as unknown as Rule["steps"] });
  expect(recordAction(asks, "cam", places)).toBe("record");
});

test("запись по движению: правило включено и ждёт движения этой камеры", () => {
  const to = target([], { fromEvent: true });
  expect(recordsMotion(rule(target(["cam"]), "record", to), "cam", places)).toBe(true);
  expect(recordsMotion(rule(target(["cam"]), "record", to, { enabled: false }), "cam", places)).toBe(false);
  expect(recordsMotion(rule(target(["x"]), "record", target(["cam"])), "cam", places)).toBe(false);
});
