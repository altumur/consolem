import type { Unit } from "../../core/api/gen/contract.schemas";
import { useOwnSteps } from "../../core/draft/ownStep";
import { useT } from "../../core/i18n/I18n";
import { REPLACE } from "./replacement";

/** Замена устройства идёт мимо операции. */
export function PlanNote({ unit }: { unit: Unit }) {
  const t = useT();
  return useOwnSteps(unit.uid, REPLACE).length > 0 && <p className="sub">{t("ips.replace.noUndo")}</p>;
}
