import { useEffect } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { Unit } from "../core/api/gen/contract.schemas";

interface OpenTabs {
  unit: Unit | null;
  tabs: readonly { id: string; label: string }[];
}
// Вкладки объекта, открытого последним: поиск в шапке находит и их
const opened = createStore<OpenTabs>(() => ({ unit: null, tabs: [] }));
export const useOpenTabs = () => useStore(opened);

export function useShowTabs(unit: Unit, tabs: OpenTabs["tabs"]) {
  useEffect(() => {
    opened.setState({ unit, tabs });
  });
}
