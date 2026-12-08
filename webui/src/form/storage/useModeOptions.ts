import { useT } from "../../core/i18n/I18n";
import type { ArchiveSpec } from "./archive";

/** «Когда писать»: "" — решает сервер. */
export function useModeOptions({ archiveModes }: ArchiveSpec) {
  const t = useT();
  return [{ id: "", label: t("arc.mode.auto") }, ...archiveModes.map((id) => ({ id, label: t(`arc.mode.${id}`) }))];
}
