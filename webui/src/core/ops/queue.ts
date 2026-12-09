import { useMemo } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { getOperation } from "../api/gen/contract";
import type { Operation } from "../api/gen/contract.schemas";

/** Строка отчёта: что сделали с объектом. */
export interface JobRow {
  uid: string;
  name: string;
  /** Шаг словами: «Выключить» */
  step: string;
  /** Номер шага операции; у того, кто в неё не вошёл, его нет */
  item?: number;
  left?: { state: "skip" | "excl"; reason: string };
}
/** Операция, которую выполняет сервер. */
export interface Job {
  title: string;
  operation: Operation;
  rows: readonly JobRow[];
  /** Сервер операцию не принял: ни один шаг не выполнен */
  refused?: { error: unknown; again: (title: string) => Promise<unknown> };
}
interface Queue {
  job: Job | null;
  /** Открыто окно хода или отчёта */
  open: boolean;
  /** Чья строка «не применено» на карточке больше не нужна */
  hushed: ReadonlySet<string>;
}
export const queue = createStore<Queue>(() => ({ job: null, open: false, hushed: new Set() }));
export const useQueue = <T>(pick: (s: Queue) => T): T => useStore(queue, pick);

export type RowState = "wait" | "run" | "ok" | "fail" | "cancel" | "skip" | "excl";
export const itemOf = ({ operation }: Job, row: JobRow) => operation.items.find((i) => i.index === row.item);
export const rowState = (job: Job, row: JobRow): RowState =>
  row.left?.state ?? (job.refused ? "fail" : undefined) ?? itemOf(job, row)?.state ?? "wait";
/** Сколько строк в каждом состоянии. */
export function tally(job: Job): Record<RowState, number> {
  const out = { wait: 0, run: 0, ok: 0, fail: 0, cancel: 0, skip: 0, excl: 0 };
  for (const row of job.rows) out[rowState(job, row)]++;
  return out;
}
export const isDone = ({ operation }: Job) => operation.state === "done";

const NOBODY: ReadonlySet<string> = new Set();
/** Объекты, которые сейчас меняет операция. */
export const busyOf = (job: Job | null): ReadonlySet<string> =>
  job && !isDone(job) ? new Set(job.operation.items.map((i) => i.targetId)) : NOBODY;
export function useBusy(): ReadonlySet<string> {
  const job = useQueue((s) => s.job);
  return useMemo(() => busyOf(job), [job]);
}

type Read = (id: string) => Promise<Operation>;
/** Следить за операцией до конца. Мгновенная на экране не появляется. */
export async function track(
  title: string,
  operation: Operation,
  names: ReadonlyMap<string, string> = new Map(),
  pause = 400,
  read: Read = getOperation,
): Promise<Operation> {
  if (operation.state === "done") return operation;
  const rows = operation.items.map(({ targetId, index }) => ({
    uid: targetId,
    name: names.get(targetId) ?? targetId,
    step: title,
    item: index,
  }));
  return showJob({ title, operation, rows }, pause, read);
}
/** Показать операцию и следить за ней до конца. */
export async function showJob(job: Job, pause = 400, read: Read = getOperation): Promise<Operation> {
  queue.setState({ job, hushed: new Set() });
  return untilDone(job.operation, pause, read, (operation) => {
    if (queue.getState().job?.operation.id === operation.id) queue.setState({ job: { ...job, operation } });
  });
}
/** Дождаться конца операции. */
export async function untilDone(
  start: Operation,
  pause = 400,
  read: Read = getOperation,
  onStep?: (operation: Operation) => void,
): Promise<Operation> {
  let op = start;
  // Обрыв связи операцию не прерывает: спрашиваем снова, но не бесконечно
  let misses = 0;
  while (op.state !== "done") {
    await new Promise((ok) => setTimeout(ok, pause));
    try {
      op = await read(op.id);
      misses = 0;
    } catch (e) {
      if (++misses > 5) throw e;
      continue;
    }
    onStep?.(op);
  }
  return op;
}
const NO_OPERATION: Operation = {
  id: "",
  state: "done",
  createdAt: "",
  finishedAt: null,
  revertOf: null,
  retryOf: null,
  redoOf: null,
  total: 0,
  done: 0,
  ok: 0,
  failed: 0,
  cancelled: 0,
  items: [],
  single: false,
  revertible: false,
  redoable: false,
};
/** Сервер операцию не принял: отчёт, из которого её отправляют снова. */
export function showRefused(title: string, rows: readonly JobRow[], refused: NonNullable<Job["refused"]>) {
  queue.setState({ job: { title, operation: NO_OPERATION, rows, refused }, open: true, hushed: new Set() });
}
/** Убрать законченную операцию с экрана. */
export function dismiss() {
  queue.setState({ job: null, open: false });
}
/** Правки объекта сброшены: о неудаче карточка больше не говорит. */
export function hush(uid: string) {
  queue.setState((s) => ({ hushed: new Set([...s.hushed, uid]) }));
}
