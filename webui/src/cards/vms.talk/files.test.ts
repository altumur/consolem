import { expect, test } from "vitest";
import { fileName, moved } from "./files";

test("имя файла — своё или конец пути", () => {
  expect(fileName({ path: "C:\\Sounds\\alarm.wav" })).toBe("alarm.wav");
  expect(fileName({ path: "/srv/a.wav", name: "Тревога" })).toBe("Тревога");
});

test("файл выше и ниже", () => {
  expect(moved(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
  expect(moved(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
});
