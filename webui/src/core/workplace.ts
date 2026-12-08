import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

/** Опции рабочего места: живут в этом браузере. */
const KEY = "consolem.p32.ws";
type Values = Readonly<Record<string, unknown>>;

function saved(): Values {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}) as Values;
  } catch {
    return {};
  }
}
const workplace = createStore<Values>(saved);
export const useWorkplace = () => useStore(workplace);

export function setWorkplace(id: string, value: unknown) {
  workplace.setState({ [id]: value });
  try {
    localStorage.setItem(KEY, JSON.stringify(workplace.getState()));
  } catch {
    // Выбор живёт до перезагрузки
  }
}
