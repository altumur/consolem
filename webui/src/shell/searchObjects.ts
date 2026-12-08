import { useQuery } from "@tanstack/react-query";
import { listUnits } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useFavorites } from "../core/favorites";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { unitsByIds } from "../core/units/lists";
import { searchKinds, setPicked, setStatus, useTreeFilter } from "../tree/filter";
import { useTreeView } from "../tree/useTree";
import { kindIcon } from "../ui/kindIcon";
import { toast } from "../ui/toasts";
import { usePlaceOf } from "./usePlaceOf";
import type { Target } from "./useSearchTargets";

const FOUND = 20;
const RECENT = 6;
const NOT_IN_FOLDERS = ["vms.server/1", "vms.archive/1", "vms.volume/1"];
const LAST = ["core.folder/1", "vms.archive/1", "vms.volume/1"];

/** Объекты в списке поиска: недавние и найденные в других срезах. */
export function useObjectTargets(q: string, open: boolean): { recent: Target[]; found: Target[] } {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const { kinds, limits } = system;
  const { slice, group } = useTreeView();
  const steps = useNav((s) => s.steps);
  const go = useNav((s) => s.go);
  const favorites = useFavorites();
  const narrowed = useTreeFilter((s) => s.status !== null || s.picked !== null);

  const hardware = useNav((s) => s.place.app === "hw");
  // По папкам серверов и хранилищ в дереве нет
  const inTree = (hardware ? searchKinds(kinds, slice) : []).filter(
    (k) => group !== "folder" || !NOT_IN_FOLDERS.some((p) => isOf(system, k, p)),
  );
  const elsewhere = searchKinds(kinds, "all").filter((k) => !inTree.includes(k));
  const found = useQuery({
    queryKey: ["units", "elsewhere", hardware && slice, group, q],
    enabled: open && q.length > 1 && elsewhere.length > 0,
    staleTime: 0,
    queryFn: async () => (await listUnits({ q, kind: elsewhere.join(","), limit: FOUND })).items,
  }).data;
  const ids = [...new Set(steps.toReversed().flatMap((s) => s.place.node ?? []))]
    .filter((id) => !favorites.some((f) => f.id === id))
    .slice(0, RECENT);
  const recent = useQuery({
    queryKey: ["units", "recent", ids.join(",")],
    enabled: open && !q && ids.length > 0,
    queryFn: () => unitsByIds(ids, limits.idsMax),
  }).data;

  const units = (q ? found : recent) ?? [];
  const placeOf = usePlaceOf(units);
  const markOf = (u: Unit) =>
    isOf(system, u.kind, "vms.archive/1")
      ? t("search.mark.archive")
      : isOf(system, u.kind, "vms.volume/1")
        ? t("search.mark.volume")
        : isOf(system, u.kind, "core.folder/1")
          ? t("search.mark.folder")
          : text(kinds.get(u.kind)?.label) || t("search.mark.object");
  // Устройства, потом папки, потом хранилища
  const rank = (u: Unit) => LAST.findIndex((p) => isOf(system, u.kind, p));
  const targets = (q ? units.toSorted((a, b) => rank(a) - rank(b)) : units).map((u): Target => ({
    id: u.uid,
    mark: markOf(u),
    title: u.name,
    sub: placeOf(u),
    icon: kindIcon(kinds.get(u.kind)?.icon ?? u.kind),
    go: () => {
      go({ app: "hw", node: u.uid, tab: "gen" }, { link: true });
      // Отбор спрятал бы то, ради чего сюда шли
      if (narrowed) {
        setStatus(null);
        setPicked(null);
        toast(t("search.filtersOff"));
      }
    },
  }));
  return q ? { recent: [], found: targets } : { recent: targets, found: [] };
}
