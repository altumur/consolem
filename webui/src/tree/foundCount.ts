import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

// Сколько нашло дерево: об этом говорит и список под полем поиска
const found = createStore<{ count: number }>(() => ({ count: 0 }));
export const useFoundCount = () => useStore(found, (s) => s.count);
export const setFoundCount = (count: number) => {
  found.setState({ count });
};
