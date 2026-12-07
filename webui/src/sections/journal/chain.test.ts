import { expect, test } from "vitest";
import type { Operation } from "../../core/api/gen/contract.schemas";
import { actionsOf } from "./chain";

const op = (id: string, more: Partial<Operation> = {}): Operation => ({
  id,
  state: "done",
  createdAt: "",
  finishedAt: null,
  revertOf: null,
  retryOf: null,
  redoOf: null,
  total: 1,
  done: 1,
  ok: 1,
  failed: 0,
  cancelled: 0,
  items: [],
  single: true,
  revertible: false,
  redoable: false,
  ...more,
});

test("отменить повтор можно у исходной правки", () => {
  const first = op("1");
  const redo = op("3", { redoOf: "1", revertible: true });
  const all = [redo, op("2", { revertOf: "1" }), first];
  expect(actionsOf(first, all)).toEqual({ undo: redo });
  expect(actionsOf(redo, all)).toEqual({});
});

test("исходной правки в списке нет — кнопка у повтора", () => {
  const redo = op("3", { redoOf: "1", redoable: true });
  expect(actionsOf(redo, [redo])).toEqual({ redo });
});
