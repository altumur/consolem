import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { unitsQuery } from "../core/units/lists";
import { unitQuery } from "../core/units/queries";
import { useStorages } from "../form/storage/useVolumes";

/** Удаление хранилища, тома или папки словами; другой объект — null. */
export function useStorageDelete(unit: Unit | undefined) {
  const t = useT();
  const system = useSystem();
  const archive = unit && isOf(system, unit.kind, "vms.archive/1") ? unit : null;
  const volume = unit && isOf(system, unit.kind, "vms.volume/1") ? unit : null;
  const { volumes } = useStorages(archive?.domainId ?? null);
  const cameras = useQuery({
    ...unitsQuery({ implements: "vms.camera/1", archiveId: archive?.uid ?? "" }),
    enabled: archive !== null,
  }).data;
  const owner = useQuery({ ...unitQuery(volume?.parentId ?? ""), enabled: volume?.parentId != null }).data;
  const folder = unit && isOf(system, unit.kind, "core.folder/1") ? unit : null;
  const inside = useQuery({ ...unitsQuery({ folderId: folder?.uid ?? "" }), enabled: folder !== null }).data;
  if (folder) {
    const kept = inside?.filter((u) => !isOf(system, u.kind, "core.folder/1")).length;
    return {
      title: t("delete.folder"),
      text: t("delete.folder.text", { name: folder.name }),
      warn: kept ? t("delete.folder.stay", { n: kept }) : null,
      done: null,
    };
  }
  if (archive) {
    const n = volumes.filter((v) => v.parentId === archive.uid).length;
    return {
      title: t("delete.archive"),
      text: t("delete.archive.text", { name: archive.name, n }),
      warn: cameras?.length ? t("delete.archive.cameras", { n: cameras.length }) : null,
      done: t("delete.archive.done"),
    };
  }
  if (!volume) return null;
  const { disk, bucket } = volume.properties;
  const name = !bucket && typeof disk === "string" && disk ? disk : volume.name;
  return {
    title: t("delete.volume"),
    text: t("delete.volume.text", { name, archive: owner?.name ?? "" }),
    warn: null,
    done: t("delete.volume.done"),
  };
}
