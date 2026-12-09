import { useT } from "../../core/i18n/I18n";
import type { PlanValueProps } from "../../core/kinds/card";
import { replicationOf } from "../../form/storage/edge";
import { useNames } from "../../form/RefField";
import { useFramesText } from "./useReplication";

/** Постоянная репликация в плане: «Забирать всё, «Архив», 10 Мбит/с». */
export function ReplicationValue({ value }: PlanValueProps) {
  const t = useT();
  const framesText = useFramesText();
  const { all, archiveId, speedLimitMbps, frameSkip, excluded } = replicationOf(value);
  const name = useNames(archiveId ? [archiveId] : []).get(archiveId ?? "");
  return [
    t(all ? "eov.rep.all" : "eov.rep.off"),
    name && `«${name}»`,
    speedLimitMbps > 0 && t("edge.plan.speed", { n: speedLimitMbps }),
    frameSkip !== "none" && t("edge.plan.frames", { what: framesText(frameSkip).toLowerCase() }),
    excluded.length > 0 && t("edge.plan.excluded", { n: excluded.length }),
  ]
    .filter(Boolean)
    .join(", ");
}
