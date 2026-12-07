import { expect, test } from "vitest";
import { around, covers, DAY, HOUR, scaled, ticksOf } from "./ticks";

test("деления по местным суткам и часам", () => {
  const offset = -3 * HOUR;
  const midnight = Date.UTC(2026, 0, 2) + offset;
  const labels = ticksOf(midnight - HOUR, midnight + HOUR, offset).filter((t) => t.label);
  expect(labels.find((t) => t.at === midnight)?.label).toBe("day");
  expect(labels.filter((t) => t.at !== midnight).every((t) => t.label === "time")).toBe(true);
  expect(labels.length).toBeLessThanOrEqual(9);
  expect(ticksOf(0, 60_000, 0).some((t) => t.label === "seconds")).toBe(true);
});

test("масштаб: от минуты до 31 суток", () => {
  expect(scaled(HOUR, true)).toBe(0.8 * HOUR);
  expect(scaled(60_000, true)).toBe(60_000);
  expect(scaled(31 * DAY, false)).toBe(31 * DAY);
});

test("прочитанного хватает: будущее и последние две минуты не читаем", () => {
  const now = 100 * HOUR;
  expect(covers({ from: now - HOUR, to: now }, now, HOUR, now + 60_000)).toBe(true);
  expect(covers({ from: now - HOUR, to: now }, now + HOUR, HOUR, now + HOUR)).toBe(false);
  expect(covers({ from: now - HOUR, to: now }, now - HOUR, HOUR, now)).toBe(false);
  expect(around(now, HOUR, now)).toEqual({ from: now - HOUR, to: now });
});
