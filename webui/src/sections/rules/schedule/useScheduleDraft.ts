import { useState, type KeyboardEvent } from "react";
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

/** Ctrl+Z — шаг назад, с Shift — вперёд. */
export const undoKeys =
  ({ undo, redo }: { undo: (() => void) | null; redo: (() => void) | null }) =>
  (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.code !== "KeyZ") return;
    e.preventDefault();
    (e.shiftKey ? redo : undo)?.();
  };
