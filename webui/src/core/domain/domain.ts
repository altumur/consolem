import { useQuery } from "@tanstack/react-query";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { listUnits } from "../api/gen/contract";
import { hasProfile } from "../kinds/system";
import { useSystem } from "../kinds/SystemProvider";

/** Домен, выбранный в рельсе: сужает все разделы. null — все домены. */
export const domainChoice = createStore<{ id: string | null }>(() => ({ id: null }));
export const useDomainChoice = () => useStore(domainChoice, (s) => s.id);
export function chooseDomain(id: string | null) {
  domainChoice.setState({ id });
}

/** Домены системы по имени. */
export function useDomains() {
  const { kinds } = useSystem();
  return useQuery({
    queryKey: ["units", "domains"],
    enabled: hasProfile(kinds, "core.domain/1"),
    queryFn: async () => {
      const { items } = await listUnits({ implements: "core.domain/1" });
      return items.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    },
  });
}
