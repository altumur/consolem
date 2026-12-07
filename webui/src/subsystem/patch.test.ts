import { expect, test } from "vitest";
import { draftPatch, patchEdits, splitPatch } from "./patch";
import type { Unit } from "../core/api/gen/contract.schemas";

const base = { uid: "u", properties: {} } as Unit;

test("правка страницы и черновик — одно и то же в обе стороны", () => {
  const patch = { port: 81, beep: null, stream: { fps: 10, codec: null }, list: [1, 2] };
  expect(draftPatch({ base, edits: patchEdits(patch) })).toEqual(patch);
});

test("имя объекта странице не уходит: это не свойство", () => {
  expect(draftPatch({ base, edits: [{ path: ["name"], value: "Имя" }] })).toEqual({});
});

test("ключ __proto__ не доходит до объектов консоли", () => {
  const patch = JSON.parse('{"stream": {"__proto__": {"evil": 1}, "fps": 5}}') as Record<string, unknown>;
  expect(patchEdits(patch)).toEqual([{ path: ["properties", "stream", "fps"], value: 5 }]);
});

test("консоль берёт только поля схемы, которые можно менять", () => {
  const schema = { properties: { a: {}, ro: { readOnly: true }, once: { "x-transient": true } } };
  const { taken, refused } = splitPatch(schema, { a: 1, ro: 2, once: 3, none: 4, constructor: 5 });
  expect(taken).toEqual({ a: 1 });
  expect(refused).toEqual(["ro", "once", "none", "constructor"]);
});
