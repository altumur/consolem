import { expect, test } from "vitest";
import { BRIDGE_OPS } from "../../core/api/gen/bridgeOps";
import type { Json } from "../messages";
import { toRequest } from "./request";

function make(name: string, params: Json, body?: unknown) {
  const op = BRIDGE_OPS.get(name);
  if (!op) throw new Error(name);
  return toRequest(name, op, params, body);
}
const refused = (name: string, params: Json, body?: unknown) => {
  try {
    make(name, params, body);
  } catch (e) {
    return (e as { details: { field?: string } }).details.field;
  }
  return "принято";
};

test("параметры пути и запроса", () => {
  expect(make("getUnit", { uid: "../test/reset" }).path).toBe("/units/..%2Ftest%2Freset");
  expect(make("listUnits", { ids: ["a", "b"], limit: 5, cursor: "" }).path).toBe("/units?ids=a%2Cb&limit=5");
});

test("значение, которое уводит на другой путь, и незнакомый параметр — отказ", () => {
  for (const uid of ["..", ".", "", undefined, { a: 1 }]) expect(refused("getUnit", { uid })).toBe("/params/uid");
  expect(refused("getUnit", { uid: "a", evil: 1 })).toBe("/params/evil");
  expect(refused("listUnits", { ids: [{}] })).toBe("/params/ids");
});

test("команда уходит с ключом повтора", () => {
  const at = { uid: "u", action: "ARM" };
  expect(make("runUnitAction", at).body).toMatchObject({ idempotencyKey: expect.any(String) as string });
  expect(make("runUnitAction", at, { params: { a: 1 }, idempotencyKey: "свой" }).body).toEqual({
    params: { a: 1 },
    idempotencyKey: "свой",
  });
  expect(refused("runUnitAction", at, "строка")).toBe("/body");
});

test("путей стенда и закрытых операций у моста нет", () => {
  expect([...BRIDGE_OPS.values()].filter((op) => op.path.startsWith("/test/"))).toEqual([]);
  for (const name of ["startUnitLive", "applyAccess", "putRule"]) expect(BRIDGE_OPS.has(name)).toBe(false);
});
