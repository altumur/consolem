import { useSuspenseQueries } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { kindsQuery, meQuery, referenceQuery } from "./queries";
import { buildSystem, type System } from "./system";

const SystemContext = createContext<System | null>(null);

/** Консоль рисуется, когда известно, что умеет система. До этого — Suspense, отказ — граница ошибок выше. */
export function SystemProvider({ children }: { children: ReactNode }) {
  const [reference, kinds] = useSuspenseQueries({ queries: [referenceQuery, kindsQuery, meQuery] });
  const system = useMemo(() => buildSystem(reference.data, kinds.data.list), [reference.data, kinds.data.list]);
  return <SystemContext value={system}>{children}</SystemContext>;
}

export function useSystem(): System {
  const system = useContext(SystemContext);
  if (!system) throw new Error("useSystem вне SystemProvider");
  return system;
}
