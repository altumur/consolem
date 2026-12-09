import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { ListUnitsParams, UnitKind } from "../core/api/gen/contract.schemas";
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

const PLACES = ["core.domain/1", "core.folder/1", "vms.server/1", "vms.archive/1", "vms.volume/1", "vms.stream/1"];

/** Виды, которые срез ищет; "any" — все. «Оборудование» ищет устройства, а не места. Документы и части детекторов строками дерева не бывают. */
export function searchKinds(kinds: KindsOf, slice: string): string[] {
  const all = [...kinds.values()].filter(
    (k) => k.shape !== "document" && k.implements?.includes("vms.subdetector/1") !== true,
  );
  const inView = (view: string) =>
    all.filter((k) => k["x-ui-category"]?.some((c) => (c.view as string | undefined) === view));
  const withProfile = (...profiles: string[]) =>
    all.filter((k) => k.implements?.some((p) => profiles.includes(p)) === true);
  const found =
    slice === "cam"
      ? devices(all).filter((k) => !inView("sys").includes(k) && !withProfile("vms.detector/1").includes(k))
      : slice === "acfa"
        ? [...inView(slice), ...withProfile("vms.acs/1")]
        : slice === "srv"
          ? [...inView("sys"), ...withProfile("vms.server/1")]
          : slice === "arch"
            ? withProfile("vms.archive/1", "vms.volume/1", "vms.edge/1")
            : slice === "det"
              ? withProfile("vms.detector/1")
              : slice === "all"
                ? all.filter((k) => !withProfile(...PLACES).includes(k))
                : all;
  return [...new Set(found.map((k) => k.kind))];
}
const devices = (kinds: UnitKind[]) =>
  kinds.filter((k) => !k.implements?.some((p) => PLACES.includes(p) || p === "vms.acs/1"));

/** Какие из видов среза отбирают по состоянию: в «Оборудовании» — устройства и службы. */
export function statusKinds(kinds: KindsOf, slice: string): string[] {
  const own = new Set(searchKinds(kinds, slice));
  const shown = [...kinds.values()].filter((k) => own.has(k.kind));
  return (slice === "all" ? devices(shown) : shown).map((k) => k.kind);
}
