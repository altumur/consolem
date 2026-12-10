import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { addSteps, drafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { toast } from "../../ui/toasts";
import { kindsUnder } from "../AddDialog";
import { placeOf, plannedVolumes, useStorages } from "./useVolumes";
import { useVolumeWords } from "./useVolumeWords";
import { volumeName } from "./volume";
import { NEW_VOLUME } from "./volumeDraft";
import { useSizeText } from "./size";
import { useNewVolume, VolumeForm } from "./VolumeForm";

/** Вид тома, который создают в хранилище этого вида. */
export const volumeKind = (system: System, archiveKind: string) =>
  kindsUnder(system, archiveKind).find((kind) => isOf(system, kind, "vms.volume/1"));

/** «Новый том»: ложится в план хранилища. */
export function VolumeDialog({ archive, onClose }: { archive: Unit; onClose: () => void }) {
  const t = useT();
  const system = useSystem();
  const words = useVolumeWords();
  const [draft, setDraft] = useState(NEW_VOLUME);
  const place = placeOf(system, archive);
  const { volumes } = useStorages(place.domainId);
  const [planned] = useState(() => plannedVolumes(system, drafts.getState().steps[archive.uid] ?? []));
  const siblings = [...volumes.filter((v) => v.parentId === archive.uid), ...planned].map((v) => v.properties);
  const { value, properties, problem, room } = useNewVolume(place, siblings, draft);
  const sizeText = useSizeText();
  const add = () => {
    const kind = volumeKind(system, archive.kind);
    if (!kind || !properties) return;
    const name = volumeName(place, properties);
    const steps = drafts.getState().steps[archive.uid] ?? [];
    addSteps(archive.uid, [
      {
        owner: archive.uid,
        step: Math.max(0, ...steps.map((s) => s.step)) + 1,
        op: "createUnits",
        item: { uid: archive.uid, createUnit: { kind, parentId: archive.uid, name, properties: { ...properties } } },
        // План построен по этой версии хранилища: чужая правка за это время — 412, как в старой
        version: archive.version,
        label: t("stor.new.row", { name }),
        result: [words.about(place, properties), properties["attachExisting"] && t("arc.volumes.withRecords")]
          .filter(Boolean)
          .join(" · "),
      },
    ]);
    toast(t("stor.new.planned"));
    onClose();
  };
  return (
    <Dialog
      title={t("stor.new.title", { name: archive.name })}
      wide
      className="av-box"
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <span className="tfoot-gap" />
          <span className="dc-sum">
            {room ? t("stor.size.noRoom", { disk: room.disk, free: sizeText(room.free) }) : problem && t(problem)}
          </span>
          <Button primary disabled={problem !== null} onClick={add}>
            {t("sections.toPlan")}
          </Button>
        </>
      }
    >
      <div className="av-body">
        <VolumeForm place={place} value={value} draft={draft} onChange={setDraft} />
      </div>
    </Dialog>
  );
}
