import { expect, test } from "vitest";
import { areaOf, frameOrder, isArea, videoOrder } from "./exportStart";

const HOUR = 3_600_000;
const now = { uid: "c", head: null, shown: { from: 0, to: HOUR } };

test("запись: момент на экране, видимый час, иначе — как предложит заказ", () => {
  expect(videoOrder({ ...now, head: 100_000 }).periods).toEqual([{ from: 70_000, to: 130_000 }]);
  expect(videoOrder(now).periods).toEqual([{ from: 0, to: HOUR }]);
  expect(videoOrder({ ...now, shown: { from: 0, to: 2 * HOUR } }).periods).toBeUndefined();
});

test("кадр: живой или из записи", () => {
  expect(frameOrder(now, null, true)).toEqual({ cameras: [{ uid: "c" }], format: "jpg", live: true });
  const area = { x: 0, y: 0, w: 0.5, h: 0.5 };
  expect(frameOrder({ ...now, head: 5000 }, area, true)).toEqual({
    cameras: [{ uid: "c", area }],
    format: "jpg",
    periods: [{ from: 5000, to: 6000 }],
  });
});

test("область: из любого угла в любой", () => {
  expect(areaOf([0.75, 0.5], [0.25, 0.1234])).toEqual({ x: 0.25, y: 0.123, w: 0.5, h: 0.377 });
  expect(isArea(areaOf([0.5, 0.5], [0.51, 0.9]))).toBe(false);
});
