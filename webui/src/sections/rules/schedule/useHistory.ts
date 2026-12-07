import { useState } from "react";

interface History<T> {
  past: T[];
  value: T;
  future: T[];
}
/** Правка с шагами назад и вперёд. */
export function useHistory<T>(first: T) {
  const [h, setH] = useState<History<T>>({ past: [], value: first, future: [] });
  const back = h.past.at(-1);
  const next = h.future[0];
  return {
    value: h.value,
    set: (value: T) => setH({ past: [...h.past, h.value], value, future: [] }),
    reset: (value: T) => setH({ past: [], value, future: [] }),
    undo:
      back === undefined
        ? null
        : () => setH({ past: h.past.slice(0, -1), value: back, future: [h.value, ...h.future] }),
    redo:
      next === undefined ? null : () => setH({ past: [...h.past, h.value], value: next, future: h.future.slice(1) }),
  };
}
