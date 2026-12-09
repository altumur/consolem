import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { Unit } from "../core/api/gen/contract.schemas";
import type { FolderTask } from "./FolderDialog";
import type { Row } from "./rows";

/** Окно, которое открывает меню объекта. */
type UnitTask =
  | { do: "remove"; ids: readonly string[] }
  | { do: "folder"; task: FolderTask }
  /** kinds null — всё, что бывает под объектом */
  | { do: "add"; parent: Unit; kinds: readonly string[] | null }
  /** Плагин на сервере или в домене */
  | { do: "plugin"; at: Unit }
  | { do: "volume"; archive: Unit }
  /** К другой камере */
  | { do: "camera"; unit: Unit }
  /** Принять в домен все нераспределённые серверы */
  | { do: "accept"; domainId: string; at: number }
  | { do: "clear"; folder: { uid: string; name: string } };
/** Имя, которое правят в строке дерева. */
interface Renaming {
  id: string;
  field: "name" | "short";
}
interface Tasks {
  task: UnitTask | null;
  renaming: Renaming | null;
  /** Где вводят имя новой папки в таблице */
  addingIn: string | null;
  /** Строки дерева на экране и чем их сворачивают */
  rows: readonly Row[];
  fold: (row: Row, open: boolean) => void;
}
export const tasks = createStore<Tasks>(() => ({
  task: null,
  renaming: null,
  addingIn: null,
  rows: [],
  fold: () => undefined,
}));
export const useTasks = <T>(pick: (s: Tasks) => T): T => useStore(tasks, pick);
export const openTask = (task: UnitTask | null) => tasks.setState({ task });
export const renameInTree = (renaming: Renaming | null) => tasks.setState({ renaming });
