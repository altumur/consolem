import { useQueries, useQuery } from "@tanstack/react-query";
import { getTreeChildren, listUnits } from "../../core/api/gen/contract";
import type { RuleTarget } from "../../core/api/gen/contract.schemas";
import { referenceQuery } from "../../core/kinds/queries";
import { allPages } from "../../core/units/queries";

export interface AreaUnit {
  uid: string;
  name: string;
  kind: string;
  link: string | undefined;
  /** Объект, под которым он стоит в области */
  under: string | null;
}
/** Цель пункта и виды, которые ему подходят; null — любые. */
export interface Slot {
  target: RuleTarget | null | undefined;
  kinds: readonly string[] | null;
}
interface Area {
  area: string;
  uid: string;
  kinds: readonly string[] | null;
}
const keyOf = ({ area, uid, kinds }: Area) => `${area}:${uid}|${kinds?.join() ?? "*"}`;

/** Объекты области: ветка раскладки, которую назвала система, или весь домен. */
async function readArea({ area, uid, kinds }: Area, layout: string | undefined): Promise<AreaUnit[]> {
  if (layout === undefined) {
    const read = await allPages((page) =>
      listUnits({
        ...(area === "domain" && { domainId: uid }),
        ...(kinds && { kind: kinds.join() }),
        limit: 1000,
        ...page,
      }),
    );
    return read.map((u) => ({ uid: u.uid, name: u.name, kind: u.kind, link: u.status?.link, under: u.parentId }));
  }
  const out = new Map<string, AreaUnit>();
  const seen = new Set([uid]);
  let level = [uid];
  while (level.length) {
    const read = await Promise.all(
      level.map((parentId) => allPages((page) => getTreeChildren({ layout, parentId, limit: 200, ...page }))),
    );
    level = [];
    for (const n of read.flat()) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      if (n.hasChildren) level.push(n.id);
      if (n.group || (kinds && !kinds.includes(n.kind))) continue;
      out.set(n.id, { uid: n.id, name: n.name, kind: n.kind, link: n.unit?.status?.link, under: n.parentId });
    }
  }
  return [...out.values()];
}

/** Что сейчас входит в области: номер области → объекты. Пока не прочитано, области в ответе нет. */
export function useAreas(slots: readonly Slot[]) {
  const layouts: Readonly<Record<string, string>> = useQuery(referenceQuery).data?.ruleTargets.areaLayouts ?? {};
  const wanted = new Map<string, Area>();
  for (const { target, kinds } of slots)
    for (const { area, uid } of target?.include ?? [])
      if (area !== undefined) wanted.set(keyOf({ area, uid, kinds }), { area, uid, kinds });
  const list = [...wanted.values()];
  const read = useQueries({
    queries: list.map((a) => ({
      queryKey: ["units", "ruleArea", a.area, a.uid, a.kinds, layouts[a.area]],
      queryFn: () => readArea(a, layouts[a.area]),
      staleTime: 60_000,
    })),
  });
  const found = new Map(list.map((a, i) => [keyOf(a), read[i]?.data]));
  return (area: string, uid: string, kinds: readonly string[] | null): readonly AreaUnit[] | undefined =>
    found.get(keyOf({ area, uid, kinds }));
}
