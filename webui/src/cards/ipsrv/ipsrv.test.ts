import { expect, test } from "vitest";
import { rangeError, withRange } from "./ranges";
import { archiveEdits, common, modeEdits } from "./record";

test("пара «от–до»", () => {
  const limits = { min: 0, max: 100 };
  expect(rangeError({ min: "", max: "" }, limits)).toBeNull();
  expect(rangeError({ min: "1", max: "" }, limits)).toBe("both");
  expect(rangeError({ min: "-1", max: "5" }, limits)).toBe("limits");
  expect(rangeError({ min: "9", max: "5" }, limits)).toBe("order");
  expect(rangeError({ min: "5", max: "9" }, limits)).toBeNull();
});

test("допуск канала в списке", () => {
  const one = withRange([], 2, "temperature", { min: "1", max: "5" });
  expect(one).toEqual([{ channel: 2, temperature: { min: 1, max: 5 } }]);
  const two = withRange(one, 1, "humidity", { min: "10", max: "20" });
  expect(two.map((x) => x.channel)).toEqual([1, 2]);
  expect(withRange(two, 2, "temperature", { min: "", max: "" })).toEqual([
    { channel: 1, humidity: { min: 10, max: 20 } },
  ]);
});

test("запись всех камер", () => {
  expect(common(["a", "a"])).toBe("a");
  expect(common(["a", "b"])).toBeNull();
  expect(archiveEdits({ archiveId: "", mode: "none" }, "x")).toEqual({ archiveId: "x", recordMode: "always" });
  expect(archiveEdits({ archiveId: "y", mode: "motion" }, "x")).toEqual({ archiveId: "x" });
  expect(archiveEdits({ archiveId: "y", mode: "motion" }, "").recordMode).toBe("none");
  expect(modeEdits({ archiveId: "", mode: "none", scheduleId: "" }, "always", "x", "s")).toMatchObject({
    archiveId: "x",
    recordMode: "always",
  });
  const always = { archiveId: "y", mode: "always", scheduleId: "" };
  expect(modeEdits(always, "replica", "x", "s")).toEqual({ recordMode: "replica" });
  expect(modeEdits(always, "sched", "x", "s").recordScheduleId).toBe("s");
  expect(modeEdits({ ...always, scheduleId: "own" }, "sched", "x", "s")).not.toHaveProperty("recordScheduleId");
});
