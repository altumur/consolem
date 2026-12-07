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
export const queue = createStore<{ job: Job | null }>(() => ({ job: null }));
export const useQueue = <T>(pick: (s: { job: Job | null }) => T): T => useStore(queue, pick);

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
  queue.setState({ job: null });
}
