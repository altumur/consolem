import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

export interface ServiceDraft {
  /** Объект, от которого начали */
  from: string;
  step: "what" | "where";
  kind: string;
  serverId: string;
  /** Своё имя; null — имя по умолчанию */
  name: string | null;
  values: Record<string, unknown>;
}
const store = createStore<{ draft: ServiceDraft | null }>(() => ({ draft: null }));

/** Мастер службы помнит начатое, пока его не отменят. */
export const useServiceDraft = (): ServiceDraft | null => useStore(store, (s) => s.draft);
export const editService = (change: Partial<ServiceDraft>) =>
  store.setState(({ draft }) => (draft ? { draft: { ...draft, ...change } } : {}));
export const startService = (from: string, kinds: readonly string[]) =>
  store.setState(({ draft }) =>
    draft?.from === from && (!draft.kind || kinds.includes(draft.kind))
      ? {}
      : { draft: { from, step: "what", kind: "", serverId: from, name: null, values: {} } },
  );
export const dropService = () => store.setState({ draft: null });
