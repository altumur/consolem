import { expect, test } from "vitest";
import type { Operation, OperationItem } from "../api/gen/contract.schemas";
import { ApiError } from "../api/problem";
import { resultOf } from "./kindAction";

const operation = (item: Partial<OperationItem>) =>
  ({ items: [{ index: 0, targetId: "k", code: null, ...item }] }) as Operation;
const running = operation({ state: "run" });

test("быстрая команда вида: итог сразу", async () => {
  expect(await resultOf({ result: { model: "M" } }, () => Promise.reject(new Error("не ждать")))).toEqual({
    result: { model: "M" },
  });
});

test("долгая команда вида: итог — из шага операции", async () => {
  const done = operation({ state: "ok", result: { items: [] } });
  expect(await resultOf(running, () => Promise.resolve(done))).toEqual({ result: { items: [] } });
});

test("долгая команда вида: отказ шага — отказ команды", async () => {
  const failed = operation({ state: "fail", code: "NOT_FOUND" });
  const error: unknown = await resultOf(running, () => Promise.resolve(failed)).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).problem?.code).toBe("NOT_FOUND");
});
