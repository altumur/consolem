import { expect, test } from "vitest";
import { cellOf, findDevices, sortDevices, type DeviceColumn } from "./columns";
import { itemOf, type Item } from "./items";

const item = (name: string, brief: Record<string, unknown>) =>
  itemOf(
    { id: name, kind: "camera", name, parentId: null, hasChildren: false, unit: { brief } } as never,
    false,
    null,
    { kind: () => "Камера", server: () => "" },
  );
const cell = (i: Item, c: DeviceColumn) => cellOf(i, c, () => "");
const names = (list: Item[]) => list.map((i) => i.node.name);
const items = [
  item("a", { short: "10", vendor: "Axis", mac: "AA:01" }),
  item("b", { short: "2", vendor: "Bosch" }),
  item("c", { vendor: "Axis", lat: 55.5, lon: 37.25 }),
];

test("сортирует числа числами, пустые — в конце", () => {
  expect(names(sortDevices(items, cell, { by: "short", back: false, group: "" }))).toEqual(["b", "a", "c"]);
  expect(names(sortDevices(items, cell, { by: "short", back: true, group: "" }))).toEqual(["a", "b", "c"]);
  expect(names(sortDevices(items, cell, { by: "name", back: true, group: "vendor" }))).toEqual(["c", "a", "b"]);
});

test("ищет по MAC, место пишет координатами", () => {
  expect(names(findDevices(items, "aa:01"))).toEqual(["a"]);
  expect(items.map((i) => cell(i, "geo"))).toEqual(["", "", "55.50000, 37.25000"]);
});
