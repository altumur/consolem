import { createStore } from "zustand/vanilla";
import { leaveGuards } from "../../core/draft/leave";
import type { AccessState } from "./model";

/** Черновик прав: от чего начали и что стало. null — правок нет. */
export const accessDraft = createStore<{ edit: { base: AccessState; draft: AccessState } | null }>(() => ({
  edit: null,
}));
export function dropAccessDraft() {
  accessDraft.setState({ edit: null });
}
leaveGuards.add(() => accessDraft.getState().edit !== null);
