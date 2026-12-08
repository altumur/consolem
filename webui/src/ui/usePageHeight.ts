import { useLayoutEffect, useRef } from "react";
import type { Pages } from "./usePages";

/** Высота списка не прыгает: неполная страница занимает столько же, сколько полная. Поставь ref на строки. */
export function usePageHeight({ rows, last, size }: Pages<unknown>) {
  const ref = useRef<HTMLDivElement>(null);
  const full = useRef(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.minHeight = "";
    if (last < 2 && !full.current) return;
    const row = el.offsetHeight / Math.max(1, rows.length);
    if (rows.length === size) full.current = el.offsetHeight;
    el.style.minHeight = `${Math.ceil(Math.max(full.current, row * size))}px`;
  }, [rows, last, size]);
  return ref;
}
