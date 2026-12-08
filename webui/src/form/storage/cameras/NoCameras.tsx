import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Icon } from "../../../ui/Icon";
import { placeFor } from "../../add/entries";
import { openAddWizard } from "../../add/store";

/** На сервере нет камер: найти их. */
export function NoCameras({ server: { uid, kind, domainId = null } }: { server: Unit }) {
  const t = useT();
  const system = useSystem();
  const place = placeFor(system, { uid, kind, domainId });
  if (!system.can("startDiscovery")) return null;
  return (
    <div className="lan-nocam">
      <Icon name="cctv" />
      <span>{t("contents.noCameras")}</span>
      {place && (
        <button type="button" className="lk lk-act" onClick={() => openAddWizard(place)}>
          {t("addto.findCameras")}
        </button>
      )}
    </div>
  );
}
