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
import { useNames } from "../form/RefField";
import { searchKinds } from "../tree/filter";
import { useTreeView } from "../tree/useTree";
import { kindIcon } from "../ui/kindIcon";
import type { Target } from "./useSearchTargets";

const FOUND = 20;
const RECENT = 6;
const NOT_IN_FOLDERS = ["vms.server/1", "vms.archive/1", "vms.volume/1"];
const INFRASTRUCTURE = ["core.domain/1", "vms.server/1"];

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

  // По папкам серверов и хранилищ в дереве нет
  const inTree = searchKinds(kinds, slice).filter(
    (k) => group !== "folder" || !NOT_IN_FOLDERS.some((p) => isOf(system, k, p)),
  );
  const elsewhere = searchKinds(kinds, "all").filter((k) => !inTree.includes(k));
  const found = useQuery({
    queryKey: ["units", "elsewhere", slice, group, q],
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
  // Где лежит: папка — в своём родителе, остальное — в первой своей папке
  const homeOf = (u: Unit) => (isOf(system, u.kind, "core.folder/1") ? (u.parentId ?? undefined) : u.folders?.[0]);
  const names = useNames([...new Set(units.flatMap((u) => homeOf(u) ?? []))]);
  const subOf = (u: Unit) => {
    if (INFRASTRUCTURE.some((p) => isOf(system, u.kind, p))) return t("search.infra");
    const home = names.get(homeOf(u) ?? "");
    if (isOf(system, u.kind, "core.folder/1")) return [home, u.name].filter(Boolean).join(" / ");
    return home ?? t("search.noFolder");
  };
  const targets = units.map((u): Target => ({
    id: u.uid,
    mark: text(kinds.get(u.kind)?.label) || t("search.mark.object"),
    title: u.name,
    sub: subOf(u),
    icon: kindIcon(kinds.get(u.kind)?.icon ?? u.kind),
    go: () => {
      go({ app: "hw", node: u.uid, tab: "gen" }, { link: true });
    },
  }));
  return q ? { recent: [], found: targets } : { recent: targets, found: [] };
}
