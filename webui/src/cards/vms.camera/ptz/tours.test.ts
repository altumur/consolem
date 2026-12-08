import { expect, test } from "vitest";
import { addStep, circleSec, freePreset, moveStep, newTour, putTour, tourProblems, type Tour } from "./tours";

const presets = [
  { n: 1, name: "Вход" },
  { n: 3, name: "Двор" },
];
const tour: Tour = {
  id: "a",
  name: "Обход",
  steps: [
    { preset: 1, dwellSec: 10 },
    { preset: 3, dwellSec: 20 },
  ],
  pauseSec: 5,
};

test("свободный номер пресета", () => {
  expect(freePreset(presets, 16)).toBe(2);
  expect(freePreset([{ n: 1, name: "" }], 1)).toBeNull();
});

test("круг и ошибки тура", () => {
  expect(circleSec(tour)).toBe(35);
  expect(tourProblems(tour, presets)).toEqual([]);
  expect(tourProblems({ ...tour, name: " ", steps: [{ preset: 7, dwellSec: 1 }] }, presets)).toEqual([
    { key: "fewSteps" },
    { key: "noPreset", step: 1, preset: 7 },
    { key: "noName" },
  ]);
});

test("новый тур — из первых пресетов; новая точка — со следующим пресетом", () => {
  expect(newTour("Т", presets, 1).steps.map((s) => s.preset)).toEqual([1, 3]);
  const short = { ...tour, steps: tour.steps.slice(0, 1) };
  expect(addStep(short, presets).steps.at(-1)).toMatchObject({ preset: 3, dwellSec: 10 });
  expect(moveStep(tour, 1, -1).steps.map((s) => s.preset)).toEqual([3, 1]);
});

test("сам запускается только один тур", () => {
  const was = [{ ...tour, idleStartSec: 60 }];
  const next = putTour(was, { ...tour, id: "b", idleStartSec: 30 });
  expect(next.map((t) => t.idleStartSec)).toEqual([undefined, 30]);
  expect(putTour(was, { ...tour, name: "Иначе " })).toEqual([{ ...tour, name: "Иначе" }]);
});
