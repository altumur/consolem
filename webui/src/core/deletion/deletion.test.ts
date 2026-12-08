import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cancelDelete, deletions, pauseDelete, scheduleDelete } from "./deletion";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
const key = () => deletions.getState().list[0]?.key ?? "";

test("удаляет после отсчёта, один раз", () => {
  const commit = vi.fn();
  scheduleDelete(["a"], "a", commit);
  vi.advanceTimersByTime(9_000);
  expect(commit).not.toHaveBeenCalled();
  vi.advanceTimersByTime(20_000);
  expect(commit).toHaveBeenCalledOnce();
  expect(deletions.getState().list).toEqual([]);
});

test("отмена и пауза", () => {
  const commit = vi.fn();
  scheduleDelete(["a"], "a", commit);
  pauseDelete(key(), true);
  vi.advanceTimersByTime(60_000);
  expect(commit).not.toHaveBeenCalled();
  pauseDelete(key(), false);
  cancelDelete(key());
  vi.advanceTimersByTime(60_000);
  expect(commit).not.toHaveBeenCalled();
});
