import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

// Место, к которому привела ссылка: ячейка, строка, поле
const store = createStore<{ key: string | null }>(() => ({ key: null }));
export const SHOW_MS = 2600;
export function flashAt(key: string) {
  store.setState({ key });
  setTimeout(() => {
    if (store.getState().key === key) store.setState({ key: null });
  }, SHOW_MS);
}
export const useFlashKey = () => useStore(store, (s) => s.key);
export const reveal = (el: Element | null) => {
  el?.scrollIntoView({ block: "center", inline: "center" });
};
