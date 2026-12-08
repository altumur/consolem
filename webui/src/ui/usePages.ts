import { useState } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { PAGE_SIZES } from "./pages";

// Размер общий на все списки и общий с прежней консолью
const KEY = "cfg.pageSize";
const store = createStore<{ size: number }>(() => {
  const saved = Number(localStorage.getItem(KEY));
  return { size: PAGE_SIZES.find((s) => s === saved) ?? PAGE_SIZES[0] };
});
export function setPageSize(size: number) {
  localStorage.setItem(KEY, String(size));
  store.setState({ size });
}

export interface Pages<T> {
  rows: readonly T[];
  total: number;
  at: number;
  last: number;
  size: number;
  setPage: (page: number) => void;
}
/** Страницы списка, который листает сервер: известно только, сколько всего. */
export function usePageOf(total: number): Omit<Pages<unknown>, "rows"> {
  const [page, setPage] = useState(1);
  const size = useStore(store, (s) => s.size);
  const last = Math.max(1, Math.ceil(total / size));
  return { total, at: Math.min(page, last), last, size, setPage };
}
/** Список страницами. */
export function usePages<T>(items: readonly T[]): Pages<T> {
  const pages = usePageOf(items.length);
  return { ...pages, rows: items.slice((pages.at - 1) * pages.size, pages.at * pages.size) };
}
