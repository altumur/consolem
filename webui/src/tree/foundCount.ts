import { useEffect } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

// Сколько нашло дерево или список раздела: об этом говорит и список под полем поиска
const found = createStore<{ count: number }>(() => ({ count: 0 }));
export const useFoundCount = () => useStore(found, (s) => s.count);
export const setFoundCount = (count: number) => {
  found.setState({ count });
};
/** Список слева на экране нашёл count строк. */
export function useFoundHere(count: number) {
  useEffect(() => {
    setFoundCount(count);
    return () => setFoundCount(0);
  }, [count]);
}
