import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import type { Probed } from "./serverRows";

interface Draft {
  /** Домен, чей это черновик */
  of: string;
  /** Адреса */
  text: string;
  probed: readonly Probed[];
  marked: ReadonlySet<string>;
}
const blank = (of: string): Draft => ({ of, text: "", probed: [], marked: new Set() });
const store = createStore<{ domainId: string | null; draft: Draft }>(() => ({ domainId: null, draft: blank("") }));

/** Мастер «Добавить серверы»: в какой домен; null — закрыт. */
export const useAddServers = () => useStore(store, (s) => s.domainId);
export const openAddServers = (domainId: string) =>
  store.setState(({ draft }) => ({ domainId, draft: draft.of === domainId ? draft : blank(domainId) }));
/** Закрытый мастер помнит начатое, пока его не отменят. */
export const closeAddServers = () => store.setState({ domainId: null });
export const dropAddServers = () => store.setState({ domainId: null, draft: blank("") });
export const useServersDraft = () => useStore(store, (s) => s.draft);
export const editServersDraft = (change: Partial<Draft>) =>
  store.setState(({ draft }) => ({ draft: { ...draft, ...change } }));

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
