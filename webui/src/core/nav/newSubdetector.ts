import { createStore } from "zustand/vanilla";
import { nav } from "./nav";

/** Детектор, у которого просили создать поддетектор: его окно откроет «Поддетекторы» с выбором типа. */
export const newSubdetector = createStore<{ uid: string | null }>(() => ({ uid: null }));

/** «Создать поддетектор…» из меню: как в старой — вкладка «Поддетекторы» окна детектора, выбор типа. */
export function askNewSubdetector(detector: string) {
  newSubdetector.setState({ uid: detector });
  nav.getState().go({ app: "hw", node: detector });
}
export const endNewSubdetector = () => newSubdetector.setState({ uid: null });
