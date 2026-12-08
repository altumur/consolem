import { createStore } from "zustand/vanilla";
import type { StreamMessage } from "../api/gen/contract.schemas";

/** Закрытый вопрос оператору: чем кончился, говорит только событие потока. */
export interface ClosedPrompt {
  id: string;
  reason: string;
  answer: string | null;
  by: string | null;
}
const KEPT = 4;
export const closedPrompts = createStore<{ list: readonly ClosedPrompt[] }>(() => ({ list: [] }));

export function noteClosed({ type, entityId, payload }: StreamMessage) {
  if (type !== "prompt.closed" || !entityId) return;
  const text = (name: string) => {
    const v = payload?.[name];
    return typeof v === "string" ? v : null;
  };
  const closed = { id: entityId, reason: text("reason") ?? "", answer: text("answer"), by: text("by") };
  closedPrompts.setState(({ list }) => ({ list: [...list, closed].slice(-KEPT) }));
}
