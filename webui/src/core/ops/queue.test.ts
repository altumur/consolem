import { expect, test, vi } from "vitest";
import type { Operation } from "../api/gen/contract.schemas";
import { dismiss, queue, track } from "./queue";

const op = (state: string, done = 0) => ({ id: "o1", state, done, total: 2, items: [] as unknown[] }) as Operation;

test("мгновенную операцию не показывает, долгую показывает до конца", async () => {
  await track("A", op("done", 2));
  expect(queue.getState().job).toBeNull();
  const read = vi.fn().mockResolvedValueOnce(op("running", 1)).mockResolvedValueOnce(op("done", 2));
  expect((await track("B", op("running"), new Map(), 0, read)).done).toBe(2);
  expect(queue.getState().job?.operation.state).toBe("done");
  dismiss();
});

test("обрыв связи — спрашивает снова; связи нет совсем — отказ", async () => {
  const read = vi.fn().mockRejectedValueOnce(new Error("сеть")).mockResolvedValueOnce(op("done", 2));
  expect((await track("B", op("running"), new Map(), 0, read)).state).toBe("done");
  await expect(track("B", op("running"), new Map(), 0, () => Promise.reject(new Error("сеть")))).rejects.toThrow();
  dismiss();
});
