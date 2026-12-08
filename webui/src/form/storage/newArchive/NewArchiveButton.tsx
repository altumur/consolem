import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { archiveKinds, openNewArchive } from "./openNewArchive";

/** «Создать хранилище…» на сервере или в домене. */
export function NewArchiveButton({ place }: { place: Unit }) {
  const t = useT();
  const system = useSystem();
  if (!archiveKinds(system).length) return null;
  return (
    <Button small onClick={() => openNewArchive(system, place)}>
      <Icon name="plus" />
      {t("anew.button")}
    </Button>
  );
}
