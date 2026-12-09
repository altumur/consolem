import { describe, expect, test } from "vitest";
import { GB, sizeProblem, TB } from "./size";
import {
  changeVolume,
  defaultVolume,
  isNasPath,
  volumeName,
  volumeProblem,
  type Disk,
  type VolumePlace,
} from "./volume";

const place: VolumePlace = {
  address: "disk",
  provider: null,
  object: true,
  serverId: "s",
  domainId: "d",
  kind: "archive.local",
  archiveId: null,
  name: "Офис",
};
const disk = (name: string, more: Partial<Disk> = {}): Disk => ({
  disk: name,
  sizeBytes: 4 * TB,
  system: false,
  free: 2 * TB,
  taken: null,
  others: 0,
  ...more,
});

describe("новый том", () => {
  test("несистемный свободный диск; объектное — папка, блочное — раздел", () => {
    const disks = [disk("C:", { system: true }), disk("D:", { taken: { by: null } }), disk("E:")];
    expect(defaultVolume(place, disks, [])).toMatchObject({ disk: "E:", mode: "dir", dir: "E:\\AxxonArchive\\Офис" });
    expect(defaultVolume({ ...place, object: false }, disks, [])).toMatchObject({ mode: "part", sizeBytes: 4 * TB });
  });
  test("на диске есть другой том — файл, а не раздел", () => {
    expect(defaultVolume({ ...place, object: false }, [disk("E:", { others: 1 })], [])).toMatchObject({
      mode: "file",
      file: "Офис.afs",
    });
  });
  test("все диски заняты — тома нет", () => {
    expect(defaultVolume(place, [disk("D:", { taken: { by: "Другое" } })], [])).toBeNull();
  });
  test("второй том облака — тот же бакет и ключ, другая папка", () => {
    const cloud = { ...place, address: "bucket" as const, provider: "s3" };
    expect(defaultVolume(cloud, [], [{ bucket: "b", keyId: "k", region: "eu-west-1" }])).toMatchObject({
      bucket: "b",
      region: "eu-west-1",
      path: "vms/vol2",
    });
  });
});

test("имя тома — его место", () => {
  expect(volumeName(place, { disk: "D:", mode: "dir", dir: "D:\\A" })).toBe("D:\\A");
  expect(volumeName(place, { disk: "D:", mode: "file", dir: "D:\\A", file: "x.afs" })).toBe("D:\\A\\x.afs");
  expect(volumeName({ address: "nas", provider: null }, { disk: "\\\\nas\\v", file: "x.afs" })).toBe(
    "\\\\nas\\v\\x.afs",
  );
  expect(
    volumeName({ address: "bucket", provider: "s3c" }, { endpoint: "https://s.ru/", bucket: "b", path: "vms" }),
  ).toBe("s.ru/b/vms");
});

test("смена диска переносит папку, раздел берёт размер диска", () => {
  const disks = [disk("D:"), disk("E:", { sizeBytes: 2 * TB })];
  expect(changeVolume(place, { disk: "D:", mode: "dir", dir: "D:\\A" }, { disk: "E:" }, disks)).toEqual({
    disk: "E:",
    dir: "E:\\A",
  });
  expect(changeVolume(place, { disk: "D:", mode: "part" }, { disk: "E:" }, disks)["sizeBytes"]).toBe(2 * TB);
  // Новый том из раздела в файл — 500 ГБ, как в старой; у созданного размер остаётся
  const part = { disk: "E:", mode: "part", sizeBytes: 2 * TB };
  expect(changeVolume(place, part, { mode: "file" }, disks, true)["sizeBytes"]).toBe(500 * GB);
  expect(changeVolume(place, part, { mode: "file" }, disks)["sizeBytes"]).toBeUndefined();
});

test("что не даёт взять том", () => {
  const disks = [disk("D:", { free: 100 * GB })];
  const dir = { disk: "D:", mode: "dir", dir: "D:\\A", sizeBytes: 50 * GB };
  expect(volumeProblem(place, dir, disks)).toBeNull();
  expect(volumeProblem(place, { ...dir, dir: " " }, disks)).toBe("stor.block.dir");
  expect(volumeProblem(place, { ...dir, sizeBytes: 200 * GB }, disks)).toBe("stor.block.noRoom");
  expect(volumeProblem({ address: "nas", provider: null }, { disk: "nas", login: "u" }, [])).toBe("stor.nas.format");
  expect(volumeProblem({ address: "bucket", provider: "azure" }, {}, [])).toBe("stor.block.container");
});

test("размер тома", () => {
  expect(sizeProblem(undefined, null)).toBe("none");
  expect(sizeProblem(GB / 2, null)).toBe("small");
  expect(sizeProblem(31 * TB, null)).toBe("big");
  expect(sizeProblem(2 * TB, null)).toBeNull();
});

test("путь NAS", () => {
  expect(isNasPath("\\\\nas01\\vms")).toBe(true);
  expect(isNasPath("//nas01/vms/")).toBe(true);
  expect(isNasPath("\\\\nas01")).toBe(false);
});
