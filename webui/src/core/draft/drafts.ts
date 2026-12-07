import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { ProblemError, Unit } from "../api/gen/contract.schemas";
import { edit, pointerPath, type Draft, type Path } from "./draft";

interface Drafts {
  drafts: Readonly<Record<string, Draft>>;
  /** Отказы проверки по объектам; правка поля снимает его отказ */
  errors: Readonly<Record<string, readonly ProblemError[]>>;
}
/** Один черновик на вкладку браузера: правки всех объектов ждут «Применить». */
export const drafts = createStore<Drafts>(() => ({ drafts: {}, errors: {} }));
export const useDrafts = <T>(pick: (s: Drafts) => T): T => useStore(drafts, pick);

const without = <T>(all: Readonly<Record<string, T>>, uid: string) =>
  Object.fromEntries(Object.entries(all).filter(([id]) => id !== uid));

export function editUnit(unit: Unit, path: Path, value: unknown) {
  drafts.setState((s) => {
    const draft = edit(s.drafts[unit.uid], unit, path, value);
    const left = (s.errors[unit.uid] ?? []).filter((e) => !covers(e, path));
    return {
      drafts: draft ? { ...s.drafts, [unit.uid]: draft } : without(s.drafts, unit.uid),
      errors: { ...s.errors, [unit.uid]: left },
    };
  });
}
/** Сбросить правки объекта. */
export function dropDraft(uid: string) {
  drafts.setState((s) => ({ drafts: without(s.drafts, uid), errors: without(s.errors, uid) }));
}
export function setErrors(uid: string, errors: readonly ProblemError[]) {
  drafts.setState((s) => ({ errors: { ...s.errors, [uid]: errors } }));
}

/** Отказ относится к этому полю или лежит внутри него. */
export function covers(error: ProblemError, path: Path): boolean {
  const at = pointerPath(error.field ?? "");
  return at.length > 0 && path.every((key, i) => at[i] === key);
}
