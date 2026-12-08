import { useMemo } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { getOperation } from "../api/gen/contract";
import type { Operation } from "../api/gen/contract.schemas";

/** Операция, которую выполняет сервер. */
export interface Job {
  title: string;
  operation: Operation;
  /** Имена объектов шагов по uid */
  names: ReadonlyMap<string, string>;
}
/** Объект, который в операцию не вошёл. */
export interface LeftOut {
  name: string;
  reason: string;
}
interface Queue {
  job: Job | null;
  /** По номеру операции */
  leftOut: ReadonlyMap<string, readonly LeftOut[]>;
}
export const queue = createStore<Queue>(() => ({ job: null, leftOut: new Map() }));
export const useQueue = <T>(pick: (s: Queue) => T): T => useStore(queue, pick);

/** Отчёт операции назовёт и тех, кто в неё не вошёл. */
export function noteLeftOut(operationId: string, list: readonly LeftOut[]) {
  if (list.length) queue.setState(({ leftOut }) => ({ leftOut: new Map(leftOut).set(operationId, list) }));
}

const NOBODY: ReadonlySet<string> = new Set();
/** Объекты, которые сейчас меняет операция. */
export const busyOf = (job: Job | null): ReadonlySet<string> =>
  job && job.operation.state !== "done" ? new Set(job.operation.items.map((i) => i.targetId)) : NOBODY;
export function useBusy(): ReadonlySet<string> {
  const job = useQueue((s) => s.job);
  return useMemo(() => busyOf(job), [job]);
}

/** Следить за операцией до конца. Мгновенная на экране не появляется. */
export async function track(
  title: string,
  operation: Operation,
  names: ReadonlyMap<string, string> = new Map(),
  pause = 400,
  read: (id: string) => Promise<Operation> = getOperation,
): Promise<Operation> {
  let op = operation;
  const show = op.state !== "done";
  if (show) queue.setState({ job: { title, operation: op, names } });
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
    if (queue.getState().job?.operation.id === op.id) queue.setState({ job: { title, operation: op, names } });
  }
  return op;
}
/** Убрать законченную операцию с экрана. */
export function dismiss() {
  queue.setState({ job: null, leftOut: new Map() });
}
