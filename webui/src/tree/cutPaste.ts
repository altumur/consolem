import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { inFolders, isMovableFolder, isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { useFolderMove } from "./FolderDialog";

/** Вырезанное в дереве: ждёт «Вставить». */
const cut = createStore<{ ids: readonly string[] }>(() => ({ ids: [] }));
export const useCut = () => useStore(cut, (s) => s.ids);

/** Вырезать и вставить: перенос между папками. */
export function useCutPaste() {
  const system = useSystem();
  const move = useFolderMove();
  const ids = useCut();
  const movable = (kind: string) => inFolders(system, kind) || isMovableFolder(system, kind);
  const target = ({ id, kind }: { id: string; kind: string }) =>
    !ids.includes(id) && (isOf(system, kind, "core.folder/1") || isOf(system, kind, "core.domain/1"));
  return {
    ids,
    movable,
    target,
    cut: (what: readonly string[]) => {
      cut.setState({ ids: what });
    },
    paste: (to: string) => {
      cut.setState({ ids: [] });
      void move({ ids, how: "move" }, to);
    },
  };
}
