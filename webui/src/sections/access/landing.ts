import { useEffect } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useNav } from "../../core/nav/nav";
import { SHOW_MS, useFlashKey } from "./flash";

// Какой приход по ссылке уже отморгал
const store = createStore<{ shown: number }>(() => ({ shown: 0 }));

/** Пришли по ссылке: моргают заголовок, вкладка и строка дерева. Ссылка на точное место — моргает только оно. */
export function useLanded(): string {
  const flash = useNav((s) => s.flash);
  const here = useNav((s) => s.linked === s.place);
  const shown = useStore(store, (s) => s.shown);
  const exact = useFlashKey();
  return here && shown !== flash && !exact ? "acc-flash" : "";
}

/** Отсчёт моргания — один на страницу. */
export function useLandingTimer() {
  const flash = useNav((s) => s.flash);
  useEffect(() => {
    const timer = setTimeout(() => store.setState({ shown: flash }), SHOW_MS);
    return () => clearTimeout(timer);
  }, [flash]);
}
