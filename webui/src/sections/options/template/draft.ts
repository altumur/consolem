import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { Edits, FileField } from "./model";

export interface NewFile {
  file: File;
  url: string;
}
export interface Draft {
  /** Только изменённое: остальные поля берём свежими с сервера */
  values: Edits;
  files: Partial<Record<FileField, NewFile>>;
}
export const NO_DRAFT: Draft = { values: {}, files: {} };

/** Правки шаблона по доменам: переход в другой раздел их не теряет. */
const drafts = createStore<Readonly<Record<string, Draft>>>(() => ({}));
export const useDrafts = () => useStore(drafts);
export function setDraft(uid: string, draft: Draft) {
  drafts.setState({ [uid]: draft });
}
export function dropDraft(uid: string) {
  for (const f of Object.values(drafts.getState()[uid]?.files ?? {})) URL.revokeObjectURL(f.url);
  drafts.setState({ [uid]: NO_DRAFT });
}
