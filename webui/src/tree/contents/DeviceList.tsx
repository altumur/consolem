import type { ListUnitsParams } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { kindsOfView } from "../../core/units/lists";
import { openAddWizard, type Place } from "../../form/add/store";
import { DOMAIN_COLUMNS, SERVER_COLUMNS } from "./columns";
import { DeviceTable } from "./DeviceTable";
import { useContents } from "./useContents";

/** Устройства домена или камеры сервера одной таблицей. */
export function DeviceList({
  name,
  where,
  place = null,
}: {
  name: string;
  where: Pick<ListUnitsParams, "domainId" | "serverId">;
  /** Куда добавить устройства, если их нет */
  place?: Place | null;
}) {
  const t = useT();
  const system = useSystem();
  const ofServer = where.serverId !== undefined;
  const what = ofServer ? { implements: "vms.camera/1" } : { kind: kindsOfView(system, "cam") };
  const read = useContents({ type: "units", params: { ...where, ...what } });
  return (
    <section className="card">
      <div className="ch">{t("contents.devicesTitle")}</div>
      <div className="cb">
        {read.error && !read.items ? (
          <button type="button" className="lk" onClick={read.retry}>
            {t("contents.failed")}. {t("common.retry")}
          </button>
        ) : !read.items ? (
          <p className="sub">{t("common.loading")}</p>
        ) : read.items.length ? (
          <DeviceTable
            items={read.items}
            columns={ofServer ? SERVER_COLUMNS : DOMAIN_COLUMNS}
            name={name}
            more={read.more}
            busy={read.busy}
          />
        ) : (
          <p className="sub lan-nocam">
            {t("contents.noDevices")}{" "}
            {place && (
              <button type="button" className="lk lk-act" onClick={() => openAddWizard(place)}>
                {t("addto.findCameras")}
              </button>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
