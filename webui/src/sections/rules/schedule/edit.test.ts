import { expect, test } from "vitest";
import { added, groups, normal, painted, regroup } from "./edit";
import { blankSchedule } from "../../../core/schedules";

const plan = {
  ...blankSchedule("Ночь", new Date(2026, 0, 1)),
  week: Array.from({ length: 7 }, () => [["20:00", "08:00"]]),
};

test("пересекающиеся интервалы сливаются", () => {
  expect(
    normal([
      ["08:00", "12:00"],
      ["11:00", "14:00"],
    ]),
  ).toEqual([["08:00", "14:00"]]);
  expect(added([], [0, 1440])).toEqual([["00:00", "00:00"]]);
});

test("стереть утро: интервал вчерашнего дня кончается раньше", () => {
  const next = painted(plan, [{ list: "week", n: 1 }], [0, 480], true);
  expect(next.week[0]).toEqual([["20:00", "00:00"]]);
  expect(next.week[1]).toEqual([["20:00", "08:00"]]);
});

test("стереть середину: остаток после полуночи — у следующего дня", () => {
  const next = painted(plan, [{ list: "week", n: 1 }], [60, 120], true);
  expect(next.week[0]).toEqual([["20:00", "01:00"]]);
  expect(next.week[1]).toEqual([
    ["02:00", "08:00"],
    ["20:00", "08:00"],
  ]);
});

test("добавить время сразу в два дня", () => {
  const empty = { ...plan, week: plan.week.map(() => []) };
  const next = painted(
    empty,
    [
      { list: "week", n: 0 },
      { list: "week", n: 1 },
    ],
    [540, 600],
    false,
  );
  expect(groups(next.week)).toEqual([{ interval: ["09:00", "10:00"], days: [0, 1] }]);
});

test("интервал в других днях недели", () => {
  const next = regroup(plan, ["20:00", "08:00"], [6], ["21:00", "07:00"]);
  expect(groups(next.week)).toEqual([{ interval: ["21:00", "07:00"], days: [6] }]);
});
