import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

// Место, к которому привела ссылка: ячейка, строка, поле. Новый объект на каждый приход: прежний отсчёт его не гасит
const store = createStore<{ at: { key: string } | null }>(() => ({ at: null }));
export const SHOW_MS = 2600;
export function flashAt(key: string) {
  const at = { key };
  store.setState({ at });
  setTimeout(() => {
    if (store.getState().at === at) store.setState({ at: null });
  }, SHOW_MS);
}
export const useFlashKey = () => useStore(store, (s) => s.at?.key ?? null);
export const reveal = (el: Element | null) => {
  el?.scrollIntoView({ block: "center", inline: "center" });
};
