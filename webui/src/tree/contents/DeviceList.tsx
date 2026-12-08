import type { ListUnitsParams } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { kindsOfView } from "../../core/units/lists";
import { openAddWizard, type Place } from "../../form/add/store";
import { ObjectTable } from "./ObjectTable";
import { SelectedBar } from "./SelectedBar";
import { useContents } from "./useContents";

/** Устройства домена или сервера одной таблицей. */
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
  const read = useContents({ type: "units", params: { ...where, kind: kindsOfView(system, "cam") } });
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
          <ObjectTable
            items={read.items}
            name={name}
            more={read.more}
            busy={read.busy}
            bar={(selected) => <SelectedBar selected={selected} of="units" />}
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
