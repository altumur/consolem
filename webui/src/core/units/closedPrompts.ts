import { createStore } from "zustand/vanilla";
import type { StreamMessage } from "../api/gen/contract.schemas";

/** Закрытый вопрос оператору: чем кончился, говорит только событие потока. */
export interface ClosedPrompt {
  id: string;
  reason: string;
  answer: string | null;
  by: string | null;
}
const KEPT = 50;
interface Prompts {
  list: readonly ClosedPrompt[];
  /** На сколько часы сервера впереди своих. Задержка только уменьшает разницу: верна наибольшая */
  ahead: number | null;
}
export const closedPrompts = createStore<Prompts>(() => ({ list: [], ahead: null }));

export function noteClock(at: string) {
  const ahead = Date.parse(at) - Date.now();
  if (ahead > (closedPrompts.getState().ahead ?? -Infinity)) closedPrompts.setState({ ahead });
}
export function noteClosed({ type, entityId, payload, at }: StreamMessage) {
  noteClock(at);
  if (type !== "prompt.closed" || !entityId) return;
  const text = (name: string) => {
    const v = payload?.[name];
    return typeof v === "string" ? v : null;
  };
  const closed = { id: entityId, reason: text("reason") ?? "", answer: text("answer"), by: text("by") };
  closedPrompts.setState(({ list }) => ({ list: [...list, closed].slice(-KEPT) }));
}
