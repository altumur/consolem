import { expect, test } from "vitest";
import { CHAPTERS, topicOf } from "../chapters";
import { minutes, TOPICS } from ".";

const ACTS = ["click", "menu", "type", "choose", "enter", "draw"];

test("у каждой главы списка есть шаги, лишних глав нет", () => {
  expect(Object.keys(TOPICS).sort()).toEqual([...CHAPTERS].sort());
});

test.each(CHAPTERS)("%s", (id) => {
  const { open, steps } = TOPICS[id];
  expect(steps.length).toBeGreaterThan(0);
  // Первой главе темы продолжать нечего
  if (CHAPTERS.find((c) => topicOf(c) === topicOf(id)) === id) expect(open).toBeDefined();
  for (const s of steps) {
    expect(s.ru && s.en).toBeTruthy();
    if (s.do) expect(s.at).toBeTruthy();
    for (const act of [s, ...(s.before ?? [])]) {
      if (act.do) expect(ACTS).toContain(act.do);
      if (act.do === "type" || act.do === "choose" || act.do === "draw") expect(act.text).toBeTruthy();
    }
  }
  expect(minutes([id])).toBeGreaterThan(0);
});
