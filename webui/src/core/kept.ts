import { useEffect, useState } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

interface Slot {
  owner: string;
  value: unknown;
}
const store = createStore<Readonly<Record<string, Slot | undefined>>>(() => ({}));

/** Запомнить до перезагрузки: увидит useKept с тем же именем. */
export const keep = (name: string, value: unknown, owner = "") => store.setState({ [name]: { owner, value } });

/**
 * useState, который помнит значение до перезагрузки: ушли с экрана и вернулись — отбор, сортировка и страница те же.
 * owner — чьё значение: открыли то же у другого объекта, и прежнее забыто. Без имени — обычный useState.
 */
export function useKept<T>(name: string | undefined, initial: T, owner = ""): [T, (value: T) => void] {
  const local = useState(initial);
  const slot = useStore(store, (s) => (name === undefined ? undefined : s[name]));
  const stale = slot !== undefined && slot.owner !== owner;
  useEffect(() => {
    if (stale && name !== undefined) store.setState({ [name]: undefined });
  }, [name, stale]);
  if (name === undefined) return local;
  return [slot && !stale ? (slot.value as T) : initial, (value) => keep(name, value, owner)];
}

/** Поиск по списку с этим именем. */
export const useKeptQuery = (list: string | undefined) => useKept(list && `${list}.q`, "");
