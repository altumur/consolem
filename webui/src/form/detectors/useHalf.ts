import { useState } from "react";

export type PairValue = readonly [number | undefined, number | undefined];
type Full = readonly [number, number];
/** Пара чисел уходит целиком: пока введена половина, она видна только на экране. Обе пусты — значения нет. */
export function useHalf(pair: PairValue, put: (pair: Full | undefined) => void, fits: (pair: Full) => boolean) {
  const [half, setHalf] = useState<PairValue | null>(null);
  const shown = half ?? pair;
  const change = (i: 0 | 1, n: number | undefined) => {
    const [a, b] = i ? [shown[0], n] : [n, shown[1]];
    const empty = a === undefined && b === undefined;
    const full = a !== undefined && b !== undefined && fits([a, b]) ? ([a, b] as const) : undefined;
    setHalf(empty || full ? null : [a, b]);
    if (empty || full) put(full);
  };
  return { shown, change };
}
