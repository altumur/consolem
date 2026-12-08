import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";

const store = createStore<{ domainId: string | null }>(() => ({ domainId: null }));

/** Мастер «Добавить серверы»: в какой домен; null — закрыт. */
export const useAddServers = () => useStore(store, (s) => s.domainId);
export const openAddServers = (domainId: string) => store.setState({ domainId });
export const closeAddServers = () => store.setState({ domainId: null });

const serverKind = ({ kinds, can }: System) =>
  [...kinds.values()].find((k) => isOf({ kinds, can }, k.kind, "vms.server/1"));
/** Вид сервера, который умеет опросить адреса. */
export const probeKind = (system: System): string | null => {
  const kind = serverKind(system);
  return kind?.actions?.some((a) => a.id === "probe") && system.can("runKindAction") ? kind.kind : null;
};
export const canAddServers = (system: System) => system.can("createOperation") && serverKind(system) !== undefined;
export const canCreateServer = (system: System) =>
  system.can("createUnits") && serverKind(system)?.capabilities?.includes("create") === true;
