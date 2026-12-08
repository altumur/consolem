import type { EdgeDevice } from "./useEdgeDevices";
import { useRulesOf } from "./useRulesOf";
import type { Rule } from "../../core/api/gen/contract.schemas";

/** Правила, которые забирают записи: камеры или всего встроенного хранилища. */
export function usePullRules(devices: readonly EdgeDevice[]) {
  const of = useRulesOf(devices.flatMap((d) => d.cameras));
  const camera = (uid: string) => of(uid).flatMap((r) => (r.action === "replicate" ? [r.rule] : []));
  return {
    camera,
    device: (d: EdgeDevice): Rule[] => [
      ...new Map(d.cameras.flatMap((c) => camera(c.uid)).map((rule) => [rule.id, rule])).values(),
    ],
  };
}
