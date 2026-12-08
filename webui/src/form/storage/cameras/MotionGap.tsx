import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { patchUnit } from "../../../core/api/gen/contract";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { rulesQuery } from "../../../core/rules";
import { unitKey } from "../../../core/units/queries";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import type { CameraLine } from "../archiveCameras";
import { rowsOf } from "../recording";

interface Props {
  line: CameraLine;
  gap: (text: string) => ReactNode;
}
/** Записи «По движению» не хватает правила. */
export function MotionGap({ line: { unit, archiveId }, gap }: Props) {
  const t = useT();
  const { feature, can } = useSystem();
  const client = useQueryClient();
  const problemText = useProblemText();
  const [busy, setBusy] = useState(false);
  if (!can("listRules")) return null;
  const applied = rowsOf(unit.properties, unit).some((r) => r.archiveId === archiveId && r.recordMode === "motion");
  if (feature("autoRules") && !applied)
    return <div className="lan-why lan-why-plan">{t("acam.motion.ruleSoon", { name: unit.name })}</div>;
  const createRule = async () => {
    setBusy(true);
    try {
      await patchUnit(unit.uid, { name: unit.name }, { autoRules: true }, ifMatch(unit.version));
      void client.invalidateQueries({ queryKey: unitKey(unit.uid) });
      void client.invalidateQueries({ queryKey: rulesQuery.queryKey });
    } catch (e) {
      toast(problemText(e));
    }
    setBusy(false);
  };
  return (
    <>
      {gap(t("rec.motion.noRule"))}
      {feature("autoRules") && can("patchUnit") && (
        <div className="lan-why">
          <Button small busy={busy} onClick={() => void createRule()}>
            <Icon name="plus" size={13} /> {t("rec.motion.createRule")}
          </Button>
        </div>
      )}
    </>
  );
}
