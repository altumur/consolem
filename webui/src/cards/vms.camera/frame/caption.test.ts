import { expect, test } from "vitest";
import { fits, inFrame, look, sizeOf } from "./caption";

test("чего нет у надписи — по умолчанию из схемы; size старых надписей — высота", () => {
  const fields = { color: { default: "#ff0000" }, outline: { default: true } };
  const l = look({ text: "А", pos: [0.1, 0.2], size: 64 }, fields);
  expect(l).toMatchObject({ color: "#ff0000", outline: true, pos: [0.1, 0.2] });
  expect(sizeOf(l.height)).toBe(64);
  expect(look({ text: "А", height: 0.2, size: 64 }).height).toBe(0.2);
});

test("надпись не выходит за край", () => {
  const l = look({ text: "Главный вход", pos: [0.9, 0.95], height: 0.1 });
  expect(fits(l)).toBe(false);
  expect(fits({ ...l, pos: inFrame(l, l.pos) })).toBe(true);
});
