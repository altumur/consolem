import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createLease, keyMove, pull, type Move } from "./lease";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function start() {
  const sent: Move[] = [];
  const release = vi.fn();
  return { sent, release, lease: createLease((m) => sent.push(m), release) };
}

test("движение продлевают, пока держат; отпустили — стоп один раз", () => {
  const { sent, release, lease } = start();
  lease.run({ pan: 1 });
  vi.advanceTimersByTime(3000);
  expect(sent).toHaveLength(3);
  lease.stop();
  lease.stop();
  vi.advanceTimersByTime(3000);
  expect(sent).toHaveLength(3);
  expect(release).toHaveBeenCalledTimes(1);
});

test("тянут ручку — не чаще раза в 200 мс, но другая ось уходит сразу", () => {
  const { sent, lease } = start();
  lease.run({ pan: 0.1 });
  lease.run({ pan: 0.2 });
  expect(sent).toHaveLength(1);
  lease.run({ zoom: 1 });
  expect(sent.at(-1)).toEqual({ zoom: 1 });
  vi.advanceTimersByTime(201);
  lease.run({ zoom: 0.5 });
  expect(sent).toHaveLength(3);
});

test("ход ручки ограничен кругом, у середины — мёртвая зона", () => {
  expect(pull(0.05, 0.05, 0.12)).toEqual({ pan: 0, tilt: 0 });
  expect(pull(3, 0, 0.12)).toEqual({ pan: 1, tilt: 0 });
  expect(pull(2, -2, 0.12)).toEqual({ pan: 0.71, tilt: 0.71 });
});

test("клавиши", () => {
  expect(keyMove("ArrowLeft", "ArrowLeft", 0.5)).toEqual({ pan: -0.5, tilt: 0 });
  expect(keyMove("Numpad9", "9", 0.1)).toEqual({ zoom: 0.3 });
  expect(keyMove("KeyA", "a", 0.5)).toBeNull();
});
