import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { unitsQuery } from "../core/units/lists";

export interface FolderName {
  uid: string;
  /** Путь: «Офис / Главное здание» */
  name: string;
  domainId: string;
  /** Она и папки над ней */
  path: readonly string[];
}
const folders = unitsQuery({ implements: "core.folder/1" });
const domains = unitsQuery({ implements: "core.domain/1" });

/** Все папки с путём: вложенная — под своей; и они же по доменам. */
export function useAllFolders() {
  const list = useQuery(folders).data;
  const roots = useQuery(domains).data;
  return useMemo(() => {
    const all = list && flat(list);
    const groups = (roots ?? []).map((domain) => ({
      domain,
      folders: (all ?? []).filter((f) => f.domainId === domain.uid),
    }));
    return { all, groups: groups.filter((g) => g.folders.length) };
  }, [list, roots]);
}

function flat(list: readonly Unit[]): FolderName[] {
  const known = new Set(list.map((f) => f.uid));
  const parentOf = ({ parentId }: Unit) => (parentId !== null && known.has(parentId) ? parentId : null);
  const walk = (above?: FolderName): FolderName[] =>
    list
      .filter((f) => parentOf(f) === (above?.uid ?? null))
      .flatMap((f) => {
        const name = above ? `${above.name} / ${f.name}` : f.name;
        const own = { uid: f.uid, name, domainId: f.domainId ?? "", path: [...(above?.path ?? []), f.uid] };
        return [own, ...walk(own)];
      });
  return walk();
}
