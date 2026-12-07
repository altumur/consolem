import { expect, test } from "vitest";
import { familyOf, fineFields, rivals, type Settings } from "./family";
import { areasOf, box, zonesOf } from "./zones";

const rect = { shape: "rect", name: "Вход", points: [[0.5, 0.5], [0.1, 0.1]] }; // prettier-ignore
const ex = { type: "ex", name: "Окно", points: box(0, 0, 0.2, 0.2) };

test("области читаются из zone и extraZones; без правки записываются теми же", () => {
  const values = { zone: rect, extraZones: [ex] };
  const areas = areasOf(values);
  expect(areas.map((a) => a.type)).toEqual(["in", "ex"]);
  expect(areas[0]?.points).toEqual(box(0.1, 0.1, 0.5, 0.5));
  expect(zonesOf(areas, values)).toEqual(values);
});

test("сдвинутый прямоугольник — многоугольник с тем же именем", () => {
  const [area] = areasOf({ zone: rect });
  if (!area) throw new Error();
  const moved = box(0.2, 0.2, 0.6, 0.6);
  expect(zonesOf([{ ...area, points: moved }], { zone: rect }).zone).toEqual({
    name: "Вход",
    shape: "polygon",
    points: moved,
  });
});

test("первая зона встаёт в zone, где бы ни стояла", () => {
  const extraZones = [ex, { type: "in", points: box(0.5, 0.5, 1, 1) }];
  const areas = areasOf({ extraZones });
  expect(areas.map((a) => a.type)).toEqual(["in", "ex"]);
  expect(zonesOf(areas, { extraZones })).toMatchObject({ zone: { shape: "polygon" }, extraZones: [ex] });
});

test("линию детектора области не трогают", () => {
  const line = { shape: "line", points: [[0, 0], [1, 1]] }; // prettier-ignore
  const values = { zone: line, extraZones: [ex] };
  expect(zonesOf([], values)).toEqual({ zone: line, extraZones: undefined });
});

test("семейство и несовместимые виды", () => {
  expect(familyOf({ detectorKind: "other", analyticsKind: "faceVA" })).toBe("face");
  expect(familyOf({ detectorKind: "motion", analyticsKind: "faceVA" })).toBe("motion");
  expect(familyOf({ detectorKind: "privacy" })).toBe("other");
  expect(rivals({ faceTV: ["faceVA", "faceVL"], faceVA: ["faceVL"] }, "faceVA").toSorted()).toEqual([
    "faceTV",
    "faceVL",
  ]);
});

test("поле тонкой настройки прячется вместе с тем, от чего зависит", () => {
  const names = (values: Record<string, unknown>) =>
    fineFields({ family: "tracker", values, builtin: false, has: () => true, streams: [] } as unknown as Settings).map(
      (f) => f.name,
    );
  expect(names({ longTimeUnattended: true })).toContain("longTimeIdleSec");
  expect(names({ longTimeUnattended: true, detectUnattendedObjects: false })).not.toContain("longTimeIdleSec");
  expect(names({})).toContain("abandonedSensitivity");
  expect(names({ autoSensitivity: true })).not.toContain("abandonedSensitivity");
});
