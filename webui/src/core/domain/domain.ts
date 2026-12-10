import { compareText } from "../i18n/compare";
import { useQuery } from "@tanstack/react-query";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { listUnits } from "../api/gen/contract";
import { hasProfile } from "../kinds/system";
import { useSystem } from "../kinds/SystemProvider";
import { nav, useNav } from "../nav/nav";

/** Домен, выбранный в рельсе: сужает все разделы. null — все домены. */
export const useDomainChoice = () => useNav((s) => s.domain);
/** Выбор домена — шаг истории: «Назад» возвращает прежний. */
export function chooseDomain(id: string | null) {
  nav.getState().chooseDomain(id);
}

const picker = createStore<{ open: boolean }>(() => ({ open: false }));
/** Открыть или закрыть список доменов в рельсе: «Выбрать домен» на странице опций открывает его, как в старой. */
export function askDomain(open = true) {
  picker.setState({ open });
}
export const useDomainAsked = () => useStore(picker, (s) => s.open);

/** Домены системы по имени. */
export function useDomains() {
  const { kinds } = useSystem();
  return useQuery({
    queryKey: ["units", "domains"],
    enabled: hasProfile(kinds, "core.domain/1"),
    queryFn: async () => {
      const { items } = await listUnits({ implements: "core.domain/1" });
      return items.toSorted((a, b) => compareText(a.name, b.name, true));
    },
  });
}
