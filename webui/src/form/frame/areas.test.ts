import { expect, test } from "vitest";
import type { Point } from "./geometry";
import { context, down, key, move, openAreas, pickTool, up, type Areas } from "./areas";

const limits = { areas: 2, points: 4 };
const square: Point[] = [
  [0.1, 0.1],
  [0.3, 0.1],
  [0.3, 0.3],
  [0.1, 0.3],
];
const clicks = (m: Areas, points: Point[]) => points.reduce((s, p) => up(down(s, p, null, limits), limits), m);

test("многоугольник: точки щелчками, замкнуть у первой точки", () => {
  const m = clicks(pickTool(openAreas([]), "poly"), [
    [0.1, 0.1],
    [0.5, 0.1],
    [0.5, 0.5],
    [0.105, 0.1],
  ]);
  expect(m.areas).toHaveLength(1);
  expect(m).toMatchObject({ area: 0, tool: null, started: [] });
});

test("многоугольник: меньше трёх точек не замкнуть, правый щелчок убирает последнюю", () => {
  const m = clicks(pickTool(openAreas([]), "poly"), [
    [0.1, 0.1],
    [0.5, 0.1],
  ]);
  expect(key(m, "Enter", false, limits)?.refusal).toBe("fewPoints");
  expect(context(m, null, limits).started).toHaveLength(1);
});

test("прямоугольник: протянуть или щёлкнуть два угла", () => {
  const start = down(pickTool(openAreas([]), "rect"), [0.6, 0.6], null, limits);
  const dragged = up(move(start, [0.2, 0.2]), limits);
  expect(dragged.areas[0]).toEqual([
    [0.2, 0.2],
    [0.6, 0.2],
    [0.6, 0.6],
    [0.2, 0.6],
  ]);
  const clicked = down(up(start, limits), [0.2, 0.2], null, limits);
  expect(clicked.areas).toEqual(dragged.areas);
});

test("область тянут, у края кадра она останавливается", () => {
  const m = move(down(openAreas([square]), [0.2, 0.2], "0", limits), [0, 0.2]);
  expect(m.areas[0]?.[0]).toEqual([0, 0.1]);
  expect(m.areas[0]?.[1]).toEqual([0.2, 0.1]);
});

test("точка: добавить на стороне, сдвинуть, убрать не меньше чем до трёх", () => {
  const added = up(down(openAreas([square]), [0.2, 0.05], "0+0", limits), limits);
  expect(added.areas[0]?.[1]).toEqual([0.2, 0.05]);
  const three = context(openAreas([square]), "0:3", limits);
  expect(three.areas[0]).toHaveLength(3);
  expect(context(three, "0:0", limits).refusal).toBe("fewPoints");
  const picked = up(down(openAreas([square]), [0.1, 0.1], "0:0", limits), limits);
  expect(down(picked, [0.15, 0.2], null, limits).areas[0]?.[0]).toEqual([0.15, 0.2]);
});

test("больше предела областей не добавить; Delete убирает выбранную", () => {
  const full = clicks(pickTool(openAreas([square, square]), "rect"), [
    [0.5, 0.5],
    [0.9, 0.9],
  ]);
  expect(full).toMatchObject({ refusal: "manyAreas" });
  expect(full.areas).toHaveLength(2);
  const chosen = up(down(openAreas([square]), [0.2, 0.2], "0", limits), limits);
  expect(key(chosen, "Delete", false, limits)?.areas).toEqual([]);
});

test("линия и четырёхугольник: точек ровно две и четыре", () => {
  const dragged = move(down(pickTool(openAreas([]), "line"), [0.1, 0.5], null, limits), [0.9, 0.5]);
  expect(up(dragged, limits).areas).toEqual([
    [
      [0.1, 0.5],
      [0.9, 0.5],
    ],
  ]);
  const quad = clicks(pickTool(openAreas([]), "quad"), square);
  expect(quad.areas[0]).toHaveLength(4);
  expect(quad.tool).toBeNull();
});

test("кадр детектора: точка после протяжки выбрана, Delete убирает её, а не зону; щелчок мимо снимает выбор", () => {
  const zone = { ...limits, zones: true };
  const dragged = up(move(down(openAreas([square]), [0.1, 0.1], "0:0", zone), [0.2, 0.2]), zone);
  expect(dragged).toMatchObject({ area: 0, point: 0 });
  const removed = key(dragged, "Delete", false, zone);
  expect(removed?.areas).toEqual([square.slice(1)]);
  expect(removed).toMatchObject({ area: 0, point: null });

  const chosen = up(down(openAreas([square]), [0.2, 0.2], "0", zone), zone);
  expect(key(chosen, "Delete", false, zone)).toBeNull();
  expect(key(chosen, "Backspace", false, zone)).toBeNull();

  const missed = down(dragged, [0.8, 0.8], null, zone);
  expect(missed).toMatchObject({ area: null, point: null });
  expect(missed.areas).toBe(dragged.areas);
});

test("кадр детектора: убрали последнюю точку начатой зоны — рисование кончено", () => {
  const zone = { ...limits, zones: true };
  const m = up(down(pickTool(openAreas([]), "area"), [0.1, 0.1], null, zone), zone);
  expect(m.started).toHaveLength(1);
  expect(key(m, "Backspace", false, zone)).toMatchObject({ tool: null, started: [] });
  expect(context(m, null, zone)).toMatchObject({ tool: null });
});
