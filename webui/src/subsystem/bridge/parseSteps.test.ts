import { expect, test } from "vitest";
import type { Json } from "../messages";
import { parseSteps } from "./parseSteps";
import { Refusal } from "./refusal";

const OWN = "own";
const steps = (op: string, params: Json, body?: unknown) => parseSteps(op, params, body, OWN);
function refused(op: string, params: Json, body?: unknown) {
  try {
    steps(op, params, body);
  } catch (e) {
    if (e instanceof Refusal) return [e.code, e.details.field];
  }
  return "принято";
}

test("вызов ложится на шаг операции", () => {
  expect(steps("patchUnit", { uid: "a" }, { name: "Н" })).toEqual([{ uid: "a", patch: { name: "Н" } }]);
  expect(steps("moveUnit", { uid: "a" }, { parentId: null, extra: 1 })).toEqual([{ uid: "a", move: null }]);
  const unit = { kind: "k", parentId: OWN, properties: {} };
  expect(steps("createUnits", {}, { items: [unit] })).toEqual([{ uid: OWN, createUnit: unit }]);
  const items = [{ uid: "a", folders: ["f"] }];
  expect(steps("createOperation", {}, { items })).toEqual(items);
});

test("повтор удаления — один шаг", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "a" }];
  expect(steps("deleteObjects", {}, { items })).toHaveLength(2);
});

test("свой объект страница так не меняет", () => {
  expect(refused("patchUnit", { uid: OWN }, {})).toEqual(["VALIDATION_FAILED", "/params/uid"]);
  expect(refused("deleteUnit", { uid: OWN })).toEqual(["NOT_SUPPORTED", "/params/uid"]);
  expect(refused("moveUnit", { uid: OWN }, { parentId: "x" })).toEqual(["NOT_SUPPORTED", "/params/uid"]);
  const inOperation = (step: Json) => refused("createOperation", {}, { items: [{ uid: OWN, ...step }] });
  for (const step of [{ delete: true }, { move: null }, { folders: [] }])
    expect(inOperation(step)).toEqual(["NOT_SUPPORTED", "/body/items/0/uid"]);
  expect(inOperation({ patch: {} })).toEqual(["VALIDATION_FAILED", "/body/items/0/uid"]);
});

test("тело не по схеме — отказ сразу, а не при «Применить»", () => {
  const create = (unit: Json) => refused("createUnits", {}, { items: [{ parentId: "p", ...unit }] });
  expect(create({ properties: {} })).toEqual(["VALIDATION_FAILED", "/body/items/0/kind"]);
  expect(create({ kind: "k" })).toEqual(["VALIDATION_FAILED", "/body/items/0/properties"]);
  expect(create({ kind: "k", properties: {}, evil: 1 })).toEqual(["VALIDATION_FAILED", "/body/items/0/evil"]);
  expect(refused("createUnits", {}, { items: [{ kind: "k", properties: {} }] })).toEqual(["NOT_SUPPORTED", undefined]);
  expect(refused("createUnits", {}, {})).toEqual(["VALIDATION_FAILED", "/body/items"]);
  const step = (s: Json) => refused("createOperation", {}, { items: [{ uid: "a", ...s }] });
  expect(step({ action: "ARM" })).toEqual(["NOT_SUPPORTED", undefined]);
  expect(step({ patch: {}, delete: true })).toEqual(["NOT_SUPPORTED", undefined]);
  expect(step({ patch: {}, createRule: {} })).toEqual(["NOT_SUPPORTED", undefined]);
  expect(step({ move: 5 })).toEqual(["VALIDATION_FAILED", "/body/items/0/move"]);
});
