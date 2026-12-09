import { expect, test } from "vitest";
import { fits, sortArchives, type ArchiveLine } from "./archives";

const line = (name: string, parentId: string | null, used: number, state: "ok" | "error" = "ok"): ArchiveLine => ({
  archive: { uid: name, kind: "archive.local", name, parentId, version: "1", properties: { retentionDays: used } },
  facts: { volumes: 1, sizeBytes: 1, used, noWrite: false, state },
  owner: parentId ?? "Домен",
  cameras: null,
});
const lines = [line("а", null, 10), line("б", "Сервер 2", 90, "error"), line("в", "Сервер 1", 50)];
const names = (list: readonly ArchiveLine[]) => list.map((l) => l.archive.name).join("");

test("владелец: сначала серверы, потом сетевые", () => {
  expect(names(sortArchives(lines, "owner", false, "ru"))).toBe("вба");
});
test("числа — как числа", () => {
  expect(names(sortArchives(lines, "used", true, "ru"))).toBe("бва");
});
test("отбор", () => {
  expect(names(lines.filter((l) => fits(l, "network")))).toBe("а");
  expect(names(lines.filter((l) => fits(l, "server")))).toBe("бв");
  expect(names(lines.filter((l) => fits(l, "error")))).toBe("б");
});
