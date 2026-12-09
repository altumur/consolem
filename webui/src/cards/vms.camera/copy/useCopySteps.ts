import type { OperationItemRequest, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { modelOf } from "../../../core/units/modelOf";
import { useNames } from "../../../form/RefField";
import { asFields } from "../../../form/schema";
import { useValueText } from "../../../form/useValueText";
import { useDetectorKinds } from "../rec/JobFields";
import { useFolderNames } from "./useOwners";

/** Шаг плана словами и что ещё произойдёт. */
export interface CopyStep {
  text: string;
  after: string;
}
/** Шаги копирования словами, как в плане выборки: «Режим записи «Всегда»», «Видео: разрешение, к/с». */
export function useCopySteps(source: Unit) {
  const t = useT();
  const { kinds } = useSystem();
  const valueText = useValueText();
  const detectorKinds = useDetectorKinds();
  const folderName = useFolderNames();
  const { archiveId } = source.properties;
  const names = useNames(typeof archiveId === "string" ? [archiveId] : []);
  const fields = asFields(kinds.get(source.kind)?.schema).properties ?? {};
  const model = modelOf(source);
  return (items: readonly OperationItemRequest[], mine: readonly string[]): CopyStep[] => {
    const out: CopyStep[] = [];
    const step = (text: string, after = "") => out.push({ text, after });
    for (const { patch, createUnit } of items) {
      if (createUnit) {
        const { detectorKind, builtin } = createUnit.properties;
        const kind = typeof detectorKind === "string" ? detectorKinds.label(detectorKind) : "";
        step(
          t("copy.step.detector", { name: createUnit.name ?? "", kind }),
          `${builtin === true ? t("copy.after.builtin", { model }) : t("copy.after.server")}; ${t("bulk.after.zones")}`,
        );
        continue;
      }
      const p = patch?.properties ?? {};
      if (p["archiveId"] !== undefined)
        step(
          typeof p["archiveId"] === "string"
            ? t("bulk.step.archive", { name: names.get(p["archiveId"]) ?? "" })
            : t("bulk.step.noArchive"),
          p["recordMode"] === "always" && !("preRecordSec" in p) ? t("bulk.after.archive") : "",
        );
      if (p["recordMode"] !== undefined)
        step(t("bulk.step.mode", { name: valueText(fields["recordMode"] ?? {}, p["recordMode"]) }));
      if (p["preRecordSec"] !== undefined) step(t("bulk.step.pre", { n: Number(p["preRecordSec"]) }));
      const video = (["res", "fps"] as const).filter((f) => f in p).map((f) => t(`bulk.step.${f}`));
      if (video.length)
        step(
          t("bulk.step.video", { list: video.join(", ") }),
          `${t("bulk.after.reopen")}; ${t("copy.after.model", { model })}`,
        );
      if (Array.isArray(p["overlayTexts"]))
        step(
          p["overlayTexts"].length ? t("copy.step.overlay", { n: p["overlayTexts"].length }) : t("copy.step.noOverlay"),
          t("copy.after.overlay"),
        );
      if (p["enabled"] !== undefined) step(t(p["enabled"] === false ? "bulk.disable" : "bulk.enable"));
      for (const folder of (patch?.folders ?? []).filter((f) => !mine.includes(f)))
        step(t("bulk.step.addTo", { name: folderName(folder) }));
      if (p["login"] !== undefined) step(t("bulk.access"), t("bulk.after.reconnect"));
    }
    return out;
  };
}
