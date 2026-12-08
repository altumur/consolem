import { expect, test } from "vitest";
import { checkPoints, type Point } from "./calibration";

const LIMITS = { min: 6, max: 10 };
const at = (x: number, y: number): Point => ({ x, y, pan: x / 2, tilt: -y / 4 });
const GOOD = [at(0.1, 0.4), at(0.5, 0.35), at(0.9, 0.4), at(0.2, 0.9), at(0.6, 0.8), at(0.9, 0.9)];

test("точки ложатся ровно", () => {
  const { error, ...rest } = checkPoints(GOOD, LIMITS);
  expect(error).toBeCloseTo(0, 5);
  expect(rest).toEqual({ block: [], warn: [], bad: [] });
});

test("точка далеко от остальных", () => {
  const points = GOOD.map((q, i) => (i === 3 ? { ...q, pan: q.pan + 0.1 } : q));
  expect(checkPoints(points, LIMITS)).toMatchObject({ block: [], warn: ["far"], bad: [3] });
});

test("мало точек, точки на одной линии, слишком много", () => {
  expect(checkPoints(GOOD.slice(0, 4), LIMITS).block).toContain("few");
  const line = [0.1, 0.2, 0.4, 0.6, 0.8, 0.9].map((x) => at(x, x));
  expect(checkPoints(line, LIMITS).block).toEqual(["lineFrame"]);
  expect(checkPoints(GOOD, { min: 3, max: 5 }).block).toEqual(["many"]);
});

test("поворот через 180° — не скачок", () => {
  const points = GOOD.map((q) => ({ ...q, pan: q.pan + 0.75 > 1 ? q.pan - 1.25 : q.pan + 0.75 }));
  expect(checkPoints(points, LIMITS).bad).toEqual([]);
  expect(checkPoints(points, LIMITS).error).toBeCloseTo(0, 5);
});
