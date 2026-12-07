import { createStore } from "zustand/vanilla";

export interface Toast {
  id: string;
  text: string;
  action?: { label: string; run: () => void };
}
export const toasts = createStore<{ list: Toast[] }>(() => ({ list: [] }));
const SHOW_MS = 5000;
const SHOW_ACTION_MS = 12000;

export function hideToast(id: string) {
  toasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) }));
}
/** Уведомление внизу экрана; с кнопкой висит дольше. */
export function toast(text: string, action?: Toast["action"]) {
  const id = crypto.randomUUID();
  toasts.setState((s) => ({ list: [...s.list, { id, text, ...(action && { action }) }] }));
  setTimeout(
    () => {
      hideToast(id);
    },
    action ? SHOW_ACTION_MS : SHOW_MS,
  );
}
