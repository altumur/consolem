import { useMemo } from "react";
import { useAccess } from "./AccessProvider";
import { planOf } from "./plan";
import type { PlanLine } from "./words";
import { useExceptions } from "./targets";
import { useWords } from "./useWords";

/** Строки плана: что запишет «Применить». */
export function usePlan(): PlanLine[] {
  const { server, state } = useAccess();
  const words = useWords();
  const targets = useExceptions();
  return useMemo(() => {
    const names = new Map(targets?.map((x) => [x.id, x.name]));
    return planOf(server, state, { ...words, place: (key) => names.get(key) ?? words.place(key) });
  }, [server, state, words, targets]);
}
