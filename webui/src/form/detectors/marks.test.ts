import { expect, test } from "vitest";
import { levelOf, lineAt, moveMark, newRod, NEW_GAUGE, NEW_PEOPLE, onOneLine, rodsOf } from "./marks";
import { box, frontAfter, withMeta } from "./zones";

test("новые рейки стоят не на одной прямой", () => {
  expect(onOneLine([0, 1, 2].map(newRod))).toBe(false);
  expect(onOneLine([0, 1].map(newRod))).toBe(false);
});

test("рейка остаётся вертикальной, куда бы её ни тянули", () => {
  const grab = { from: [0.22, 0.95], values: { levelingRods: [newRod(0)] }, humanAt: [0, 0] } as const;
  for (const key of ["rod:0", "rod:0:0", "rod:0:1"]) {
    const moved = moveMark({ ...grab, key }, [0.4, 0.5]);
    const [rod] = moved && "value" in moved ? rodsOf({ levelingRods: moved.value }) : [];
    expect(rod?.points[0][0]).toBe(rod?.points[1][0]);
    expect(rod?.points[1][1]).toBeLessThan(rod?.points[0][1] ?? 0);
  }
});

test("луч смотрит туда, куда его дотянули", () => {
  const grab = { key: "people:a1", from: [0, 0], values: { peopleZone: NEW_PEOPLE }, humanAt: [0, 0] } as const;
  expect(moveMark(grab, [0.46, 0.99])).toMatchObject({ value: { entryDeg: [270, 180] } });
});

test("линия уровня стоит на введённой отметке", () => {
  expect(levelOf(NEW_GAUGE, lineAt(NEW_GAUGE, NEW_GAUGE.eventLine, 5))).toBeCloseTo(5, 1);
});

test("передняя сторона переживает новую точку, но не потерю своей", () => {
  const zone = box(0.1, 0.1, 0.9, 0.9);
  expect(frontAfter(zone, zone.toSpliced(1, 0, [0.5, 0.1]), 1)).toBe(2);
  expect(frontAfter(zone, zone.toSpliced(3, 0, [0.5, 0.9]), 1)).toBe(1);
  expect(frontAfter(zone, zone.toSpliced(0, 1), 1)).toBe(0);
  expect(frontAfter(zone, zone.toSpliced(2, 1), 1)).toBeNull();
});

test("пустое поле зоны снимается", () => {
  expect(withMeta({ shape: "rect", name: "Въезд" }, "name", "")).toEqual({ shape: "rect" });
});
