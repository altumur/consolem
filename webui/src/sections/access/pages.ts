import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

export const PAGE_SIZES = [10, 25, 50, 100, 200] as const;
// Размер общий на все списки и общий с прежней консолью
const KEY = "cfg.pageSize";
const isSize = (n: number) => PAGE_SIZES.some((s) => s === n);
const read = () => {
  const n = Number(localStorage.getItem(KEY));
  return isSize(n) ? n : PAGE_SIZES[0];
};
const store = createStore<{ size: number }>(() => ({ size: read() }));
export const usePageSize = () => useStore(store, (s) => s.size);
export const pageSize = {
  set(size: number) {
    localStorage.setItem(KEY, String(size));
    store.setState({ size });
  },
};

/** Номера вокруг текущей страницы и края; null — пропуск. */
export function pageNumbers(at: number, last: number): (number | null)[] {
  const near = Array.from({ length: last }, (_, i) => i + 1).filter(
    (p) =>
      last <= 7 ||
      p === 1 ||
      p === last ||
      Math.abs(p - at) <= 1 ||
      (at <= 4 && p <= 5) ||
      (at >= last - 3 && p >= last - 4),
  );
  return near.flatMap((p, i) => (i && p - (near[i - 1] ?? 0) > 1 ? [null, p] : [p]));
}
