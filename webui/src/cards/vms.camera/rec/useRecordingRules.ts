import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getTreePaths, listRules } from "../../../core/api/gen/contract";
import type { Rule, Unit } from "../../../core/api/gen/contract.schemas";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { recordAction, recordsMotion, type Places } from "./rules";

export interface RecordingRule {
  rule: Rule;
  action: "record" | "replicate";
  /** Пишет по движению: этого ждёт режим «По движению» */
  motion: boolean;
}
export const rulesKey = ["rules"];

/** Правила автоматизации, которые пишут камеру или забирают её записи. */
export function useRecordingRules(unit: Unit): RecordingRule[] {
  const { can } = useSystem();
  const { uid } = unit;
  const rules = useQuery({
    // Новую версию камеры сервер мог дополнить правилом записи
    queryKey: [...rulesKey, unit.version],
    placeholderData: keepPreviousData,
    enabled: can("listRules"),
    staleTime: 30_000,
    queryFn: () => listRules(),
  });
  const places = usePlaces(unit);
  return (rules.data?.items ?? []).flatMap((rule) => {
    const action = recordAction(rule, uid, places);
    return action ? [{ rule, action, motion: recordsMotion(rule, uid, places) }] : [];
  });
}

// Правило называет и папку, в которой лежит папка камеры
function usePlaces(unit: Unit): Places {
  const { can, layouts } = useSystem();
  const { uid } = unit;
  const layout = layouts[0]?.id ?? "";
  const path = useQuery({
    queryKey: ["path", layout, uid],
    enabled: layout !== "" && can("getTreePaths"),
    staleTime: 60_000,
    queryFn: () => getTreePaths({ layout, ids: uid }),
  });
  const above = path.data?.items[0]?.chains.flat().map((n) => n.id) ?? [];
  const { serverId } = unit.properties;
  const own = [uid, unit.parentId, unit.domainId, serverId].filter((x): x is string => typeof x === "string");
  return new Set([...own, ...(unit.folders ?? []), ...above]);
}
