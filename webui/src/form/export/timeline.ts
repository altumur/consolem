import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { Period } from "./order";

/** Шкала «Просмотра», которую смотрели последней. */
interface Shown {
  camera: string;
  period: () => Period;
}
const shown = createStore<{ last: Shown | null }>(() => ({ last: null }));
export const setShown = (last: Shown) => {
  shown.setState({ last });
};
export const useShownCamera = () => useStore(shown, (s) => s.last?.camera);
export const shownPeriod = () => shown.getState().last?.period();
