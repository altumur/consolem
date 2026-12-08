import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useRulesOf } from "../../../form/storage/useRulesOf";

export { rulesKey, type RecordingRule } from "../../../form/storage/useRulesOf";

/** Правила автоматизации, которые пишут камеру или забирают её записи. */
export const useRecordingRules = (unit: Unit) => useRulesOf([unit], unit.version)(unit.uid);
