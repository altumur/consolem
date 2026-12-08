import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

const kept = createStore<Readonly<Record<string, unknown>>>(() => ({}));

/** Как useState, но значение живёт до перезагрузки: уход на другую вкладку и на другой объект его не теряет. */
export function useKept<T>(key: string, first: T): [value: T, set: (next: T) => void] {
  const value = useStore(kept, (s) => (key in s ? (s[key] as T) : first));
  return [value, (next) => kept.setState({ [key]: next })];
}
