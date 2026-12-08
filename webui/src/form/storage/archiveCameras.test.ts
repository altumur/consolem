import { expect, test } from "vitest";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { lineOf, preOf, sortLines } from "./archiveCameras";
import { rowsOf, setMode, toProps, type Context } from "./recording";

const cam = (name: string, properties: Record<string, unknown>): Unit => ({
  uid: name,
  kind: "camera",
  name,
  parentId: null,
  version: "1",
  properties,
});
const line = (name: string, p: Record<string, unknown>) => lineOf(cam(name, p), p, ["A"]);

test("куда пишет камера", () => {
  expect(line("1", { archiveId: "A", recordMode: "always" }).binding).toBe("here");
  expect(line("2", { archiveId: "B", recordMode: "always" }).binding).toBe("other");
  expect(line("3", { archiveId: "A", recordMode: "none" }).binding).toBe("free");
  const extra = { archiveId: "B", recordMode: "always", extraArchives: [{ archiveId: "A", recordMode: "backup" }] };
  expect(line("4", extra)).toMatchObject({ binding: "here", row: { recordMode: "backup" } });
});

test("правка не уводит строку из отбора", () => {
  const unit = cam("1", { archiveId: "A", recordMode: "always" });
  expect(lineOf(unit, { archiveId: undefined, recordMode: "none" }, ["A"])).toMatchObject({
    binding: "here",
    row: null,
  });
});

test("срок без ограничения — самый большой, без записи сюда — в конце", () => {
  const lines = [
    line("без", { archiveId: "B", recordMode: "always" }),
    line("всегда", { archiveId: "A", recordMode: "always", retentionDays: 0 }),
    line("свой", { archiveId: "A", recordMode: "always", retentionDays: 90 }),
    line("общий", { archiveId: "A", recordMode: "always" }),
  ];
  const names = (desc: boolean) => sortLines(lines, "ret", desc, () => 30).map((l) => l.unit.name);
  expect(names(false)).toEqual(["общий", "свой", "всегда", "без"]);
  expect(names(true)).toEqual(["всегда", "свой", "общий", "без"]);
});

test("предзапись берут у основного хранилища", () => {
  const p = {
    archiveId: "B",
    recordMode: "always",
    preRecordSec: 9,
    extraArchives: [{ archiveId: "A", recordMode: "always" }],
  };
  expect(preOf(line("1", p))).toBe(9);
  expect(preOf(line("2", { archiveId: "A", recordMode: "replica" }))).toBeNull();
});

test("режим в таблице привязывает и отвязывает хранилище", () => {
  const context: Context = {
    hasEdge: false,
    mainStream: "main",
    isSource: () => true,
    modes: () => ["always", "motion"],
  };
  const unit = cam("1", { archiveId: "B", recordMode: "always" });
  const added = setMode(rowsOf(unit.properties, unit), "A", "motion", context);
  expect(toProps(added, unit)).toMatchObject({
    archiveId: "B",
    extraArchives: [{ archiveId: "A", recordMode: "motion" }],
  });
  expect(setMode(added, "A", "none", context)).toHaveLength(1);
});
