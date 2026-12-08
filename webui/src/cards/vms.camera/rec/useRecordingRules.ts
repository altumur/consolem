import { useQuery } from "@tanstack/react-query";
import type { Rule, Unit } from "../../../core/api/gen/contract.schemas";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { rulesQuery } from "../../../core/rules";
import { usePlaces } from "../rules/usePlaces";
import { recordAction, recordsMotion } from "./rules";

export interface RecordingRule {
  rule: Rule;
  action: "record" | "replicate";
  /** Пишет по движению: этого ждёт режим «По движению» */
  motion: boolean;
}

/** Правила автоматизации, которые пишут камеру или забирают её записи. */
export function useRecordingRules(unit: Unit): RecordingRule[] {
  const { can } = useSystem();
  const { uid } = unit;
  const { data = [] } = useQuery({ ...rulesQuery, enabled: can("listRules") });
  const places = usePlaces(unit);
  return data.flatMap((rule) => {
    const action = recordAction(rule, uid, places);
    return action ? [{ rule, action, motion: recordsMotion(rule, uid, places) }] : [];
  });
}
