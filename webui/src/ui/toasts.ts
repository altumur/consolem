import { createStore } from "zustand/vanilla";

interface Toast {
  id: string;
  text: string;
  /** Сколько раз подряд сказали то же */
  count: number;
  action?: { label: string; run: () => void };
}
export const toasts = createStore<{ list: Toast[] }>(() => ({ list: [] }));
const SHOW_MS = 5000;
const SHOW_ACTION_MS = 12000;

export function hideToast(id: string) {
  toasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) }));
}
/** Уведомление внизу экрана; с кнопкой висит дольше. Тот же текст — не новая строка, а «×2». */
export function toast(text: string, action?: Toast["action"]) {
  const id = crypto.randomUUID();
  toasts.setState(({ list }) => {
    const same = list.find((t) => t.text === text);
    const count = (same?.count ?? 0) + 1;
    return { list: [...list.filter((t) => t !== same), { id, text, count, ...(action && { action }) }] };
  });
  setTimeout(
    () => {
      hideToast(id);
    },
    action ? SHOW_ACTION_MS : SHOW_MS,
  );
  return id;
}
