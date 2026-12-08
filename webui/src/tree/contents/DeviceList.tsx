import type { ListUnitsParams } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { kindsOfView } from "../../core/units/lists";
import { openAddWizard, type Place } from "../../form/add/store";
import { Icon } from "../../ui/Icon";
import { DOMAIN_COLUMNS, SERVER_COLUMNS } from "./columns";
import { DeviceTable } from "./DeviceTable";
import { useContents } from "./useContents";

/** Устройства домена или камеры сервера одной таблицей. */
export function DeviceList({
  name,
  where,
  domainId = null,
  place = null,
}: {
  name: string;
  where: Pick<ListUnitsParams, "domainId" | "serverId">;
  /** Домен сервера */
  domainId?: string | null;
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
      <div className="cb">
        {read.error && !read.items ? (
          <button type="button" className="lk" onClick={read.retry}>
            {t("contents.failed")}. {t("common.retry")}
          </button>
        ) : !read.items ? (
          <p className="sub">{t("common.loading")}</p>
        ) : (
          <>
            {!read.items.length && (
              <div className="lan-nocam">
                <Icon name="cctv" />
                <span>{t(ofServer ? "contents.noCameras" : "contents.noDevices")}</span>
                {place && (
                  <button type="button" className="lk lk-act" onClick={() => openAddWizard(place)}>
                    {t("addto.findCameras")}
                  </button>
                )}
              </div>
            )}
            <DeviceTable
              items={read.items}
              columns={ofServer ? SERVER_COLUMNS : DOMAIN_COLUMNS}
              name={name}
              serverId={where.serverId}
              domainId={domainId}
              more={read.more}
              busy={read.busy}
            />
          </>
        )}
      </div>
    </section>
  );
}
