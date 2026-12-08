import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useDetectorKinds } from "./JobFields";
import { useRulesOf } from "../../../form/storage/useRulesOf";

export type { RecordingRule } from "../../../form/storage/useRulesOf";

/** Правила автоматизации, которые пишут камеру или забирают её записи. */
export function useRecordingRules(unit: Unit, detects: boolean) {
  // У камеры без детекторов их событий не бывает
  const kinds = useDetectorKinds().list;
  return useRulesOf([unit], detects ? undefined : new Set(kinds))(unit.uid);
}
