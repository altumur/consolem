import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { ListUnitsParams } from "../core/api/gen/contract.schemas";
import type { Fault } from "./nodeStatus";
import type { KindsOf } from "./shape";

export const STATUSES = ["run", "nosignal", "off", "license"] as const;
/** Почему нет сигнала: «nosignal:auth». */
export type Status = (typeof STATUSES)[number] | `nosignal:${Fault}`;

/** Отбор ассистента: дерево показывает только эти объекты. */
export interface Picked {
  id: string;
  /** Список готов; нет — объекты листаются по filter */
  ids?: readonly string[];
  filter?: ListUnitsParams;
  total: number;
  /** Что отобрано, словами */
  conditions: readonly string[];
}
/** Чем сужено дерево: текст поиска и состояние или отбор ассистента. */
interface TreeFilter {
  q: string;
  /** q — короткий номер целиком */
  exactNumber: boolean;
  status: Status | null;
  picked: Picked | null;
}
const treeFilter = createStore<TreeFilter>(() => ({ q: "", exactNumber: false, status: null, picked: null }));
export const useTreeFilter = <T>(pick: (s: TreeFilter) => T): T => useStore(treeFilter, pick);

export function setQuery(q: string, exactNumber = false) {
  treeFilter.setState({ q: q.trim(), exactNumber, ...(q.trim() && { picked: null }) });
}
export function setStatus(status: Status | null) {
  treeFilter.setState({ status, ...(status && { picked: null }) });
}
export function setPicked(picked: Picked | null) {
  treeFilter.setState(picked ? { picked, q: "", status: null } : { picked });
}

/** Виды, которые срез ищет. Документы и части детекторов строками дерева не бывают. */
export function searchKinds(kinds: KindsOf, slice: string): string[] {
  const all = [...kinds.values()].filter(
    (k) => k.shape !== "document" && k.implements?.includes("vms.subdetector/1") !== true,
  );
  const inView = (view: string) =>
    all.filter((k) => k["x-ui-category"]?.some((c) => (c.view as string | undefined) === view));
  const withProfile = (...profiles: string[]) =>
    all.filter((k) => k.implements?.some((p) => profiles.includes(p)) === true);
  const found =
    slice === "cam" || slice === "acfa"
      ? inView(slice)
      : slice === "srv"
        ? [...inView("sys"), ...withProfile("vms.server/1")]
        : slice === "arch"
          ? withProfile("vms.archive/1", "vms.volume/1", "vms.edge/1")
          : slice === "det"
            ? withProfile("vms.detector/1")
            : all;
  return [...new Set(found.map((k) => k.kind))];
}
