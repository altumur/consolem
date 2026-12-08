import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getTreePaths, listRules } from "../../core/api/gen/contract";
import type { Rule, Unit } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { recordAction, recordsMotion, type Places } from "./rules";

export interface RecordingRule {
  rule: Rule;
  action: "record" | "replicate";
  /** Пишет по движению: этого ждёт режим «По движению» */
  motion: boolean;
}
export const rulesKey = ["rules"];

/** Все правила автоматизации. */
export function useRules(version = ""): Rule[] {
  const { can } = useSystem();
  const rules = useQuery({
    queryKey: [...rulesKey, version],
    placeholderData: keepPreviousData,
    enabled: can("listRules"),
    staleTime: 30_000,
    queryFn: () => listRules(),
  });
  return rules.data?.items ?? [];
}

/** Правила, которые пишут камеру или забирают её записи. version — новую версию камеры сервер мог дополнить правилом. */
export function useRulesOf(cameras: readonly Unit[], version = ""): (uid: string) => RecordingRule[] {
  const rules = useRules(version);
  const above = useAbove(rules.length ? cameras.map((c) => c.uid) : []);
  const byUid = new Map(cameras.map((c) => [c.uid, c]));
  return (uid) => {
    const camera = byUid.get(uid);
    if (!camera) return [];
    const places = placesOf(camera, above.get(uid) ?? []);
    return rules.flatMap((rule) => {
      const action = recordAction(rule, uid, places);
      return action ? [{ rule, action, motion: recordsMotion(rule, uid, places) }] : [];
    });
  };
}

function placesOf(unit: Unit, above: readonly string[]): Places {
  const { serverId } = unit.properties;
  const own = [unit.uid, unit.parentId, unit.domainId, serverId].filter((x): x is string => typeof x === "string");
  return new Set([...own, ...(unit.folders ?? []), ...above]);
}

// Правило называет и папку, в которой лежит папка камеры
function useAbove(uids: readonly string[]): ReadonlyMap<string, string[]> {
  const { can, layouts, limits } = useSystem();
  const layout = layouts[0]?.id ?? "";
  const paths = useQuery({
    queryKey: ["paths", layout, ...uids],
    enabled: layout !== "" && can("getTreePaths") && uids.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const parts: string[][] = [];
      for (let i = 0; i < uids.length; i += limits.idsMax) parts.push(uids.slice(i, i + limits.idsMax));
      return Promise.all(parts.map((ids) => getTreePaths({ layout, ids: ids.join(",") })));
    },
  });
  const items = (paths.data ?? []).flatMap((p) => p.items);
  return new Map(items.map((i) => [i.id, i.chains.flat().map((n) => n.id)]));
}
