import { useEffect, useEffectEvent, useState } from "react";
import type { Schedule, ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { rebase } from "../rebase";
import { writeOf } from "./math";
import { useHistory } from "./useHistory";

/** Правка расписания; schedule — null у нового. */
export function useScheduleDraft(schedule: Schedule | null, first: ScheduleWrite) {
  const [base, setBase] = useState(schedule);
  const draft = useHistory(first);
  const saved = base && writeOf(base);
  // Расписание изменил кто-то ещё: наша правка ложится на новое
  if (schedule && saved && schedule.version !== base.version) {
    setBase(schedule);
    draft.reset(rebase(saved, draft.value, writeOf(schedule)));
  }
  return { draft, base, setBase, dirty: JSON.stringify(draft.value) !== JSON.stringify(saved) };
}

/** Ctrl+Z — шаг назад; Ctrl+Shift+Z и Ctrl+Y — вперёд. После закраски мышью фокуса на странице нет: слушаем всю. */
export function useUndoKeys(
  { undo, redo }: { undo: (() => void) | null; redo: (() => void) | null },
  isOn: () => boolean,
) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // По клавише, а не по букве: сочетание работает и в русской раскладке
    const { code, target } = e;
    if (!(e.ctrlKey || e.metaKey) || e.altKey || (code !== "KeyZ" && code !== "KeyY") || !isOn()) return;
    // В поле шаг назад — у самого поля
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    (code === "KeyY" || e.shiftKey ? redo : undo)?.();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);
}
