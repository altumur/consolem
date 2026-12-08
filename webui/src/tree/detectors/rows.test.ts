import { expect, test } from "vitest";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { rowsOf, zoneOf } from "./rows";

const unit = (uid: string, more: Partial<Unit> = {}) => ({ uid, parentId: null, properties: {}, ...more }) as Unit;

test("детекторы папки — со всеми вложенными; сервера — где разбирают видео", () => {
  const cams = [
    unit("c1", { folders: ["f2"], properties: { serverId: "s1" } }),
    unit("c2", { properties: { serverId: "s2" } }),
  ];
  const owners = new Map(cams.map((c) => [c.uid, c]));
  const dets = [unit("d1", { parentId: "c1" }), unit("d2", { parentId: "c2" }), unit("d3", { parentId: "s1" })];
  const folders = [unit("f1"), unit("f2", { parentId: "f1" })];
  const ids = (scope: Parameters<typeof rowsOf>[3]) => rowsOf(dets, owners, folders, scope).map((r) => r.unit.uid);
  expect(ids({ of: "folder", uid: "f1" })).toEqual(["d1"]);
  expect(ids({ of: "nofolder", domainId: "d" })).toEqual(["d2", "d3"]);
  expect(ids({ of: "server", uid: "s1" })).toEqual(["d1", "d3"]);
  expect(ids({ of: "all" })).toEqual(["d1", "d2", "d3"]);
});

test("линии нет — детектору линии смотреть нечего", () => {
  const zone = (detectorKind: string, value?: unknown) =>
    zoneOf(unit("d", { properties: { detectorKind, zone: value } }));
  expect(zone("linecross")).toBe("noLine");
  expect(zone("linecross", { shape: "line" })).toBe("line");
  expect(zone("motion", { shape: "rect" })).toBe("area");
  expect(zone("motion")).toBe("whole");
});
