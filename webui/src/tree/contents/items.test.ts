import { expect, test } from "vitest";
import type { TreeNode } from "../../core/api/gen/contract.schemas";
import { csv, facets, filterItems, itemOf, search, sortItems } from "./items";

const names = { kind: (n: TreeNode) => n.kind, server: (uid: string) => uid };
function device(name: string, brief: Record<string, unknown> = {}, link: "online" | "offline" = "online") {
  const unit = { uid: name, kind: "camera", name, parentId: null, version: "1", status: { link }, brief };
  return itemOf({ id: name, kind: "camera", name, parentId: null, hasChildren: false, unit }, false, null, names);
}
const folder = (name: string) =>
  itemOf({ id: name, kind: "folder", name, parentId: null, hasChildren: true }, true, null, names);

const cams = [
  device("Камера 10", { vendor: "Axis", model: "M1", enabled: true }),
  device("Камера 2", { vendor: "Axis", model: "M2", enabled: true }, "offline"),
  device("Вход", { vendor: "Bosch", model: "B1", enabled: false, ip: "10.0.0.5" }),
];

test("состояние устройства", () => {
  expect(cams.map((c) => c.state)).toEqual(["run", "nosignal", "off"]);
});

test("папки сверху, числа в именах по величине", () => {
  const sorted = sortItems([...cams, folder("Я")], "name", false);
  expect(sorted.map((i) => i.node.name)).toEqual(["Я", "Вход", "Камера 2", "Камера 10"]);
});

test("отбор: значения считаются без своей строки, бесполезных строк нет", () => {
  const at = facets(cams, {});
  expect(at.map((f) => f.dim)).toEqual(["vendor"]);
  expect(facets(cams, { vendor: "Bosch" }).find((f) => f.dim === "vendor")?.values).toEqual([
    { value: "Axis", n: 2 },
    { value: "Bosch", n: 1 },
  ]);
  expect(filterItems(cams, { vendor: "Axis", state: "run" }).map((i) => i.node.name)).toEqual(["Камера 10"]);
});

test("поиск по адресу и модели", () => {
  expect(search(cams, "10.0.0").map((i) => i.node.name)).toEqual(["Вход"]);
  expect(search(cams, "axis m2").map((i) => i.node.name)).toEqual(["Камера 2"]);
});

test("CSV: кавычки там, где они нужны", () => {
  expect(csv([["а", 'б "в", г']])).toBe('﻿а,"б ""в"", г"');
});
