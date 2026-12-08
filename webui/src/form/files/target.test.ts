import { expect, it } from "vitest";
import { parentPath } from "./paths";
import { pickTarget } from "./target";

const here = {
  mode: "folder" as const,
  path: "D:\\Video",
  allowNew: true,
  items: [{ name: "A", path: "D:\\Video\\A", type: "folder" as const }],
};
it("выбор папки: своя, из списка, новая и чужая", () => {
  expect(pickTarget({ ...here, typed: "D:\\Video" })).toEqual({ path: "D:\\Video" });
  expect(pickTarget({ ...here, typed: "A" })).toEqual({ path: "D:\\Video\\A" });
  expect(pickTarget({ ...here, typed: "B" })).toEqual({ path: "D:\\Video\\B", fresh: "B" });
  expect(pickTarget({ ...here, typed: "E:\\B" }).path).toBeNull();
  expect(pickTarget({ ...here, typed: "B", allowNew: false }).path).toBeNull();
});
it("выбор файла: папка не подходит", () => {
  expect(pickTarget({ ...here, mode: "file", allowNew: false, typed: "A" }).path).toBeNull();
});
it("папка выше", () => {
  expect(parentPath("D:\\Video")).toBe("D:\\");
  expect(parentPath("D:\\")).toBe("");
  expect(parentPath("/opt")).toBe("/");
  expect(parentPath("\\\\nas01\\vms")).toBe("\\\\nas01");
});
