import { useIntl } from "react-intl";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { DeviceList } from "../../tree/contents/DeviceList";
import { FolderContents } from "../../tree/contents/FolderContents";
import { summaryOf } from "../../tree/domainFacts";
import { Topology } from "../../tree/topology/Topology";
import { DomainServers } from "./DomainServers";
import { GenTab } from "./GenTab";
import { LicenseTab } from "./LicenseTab";
import { ListsTab } from "./ListsTab";

export function DomainCard({ unit, tab }: { unit: Unit; tab: string }) {
  return (
    <>
      <Notes unit={unit} />
      <Tab unit={unit} tab={tab} />
    </>
  );
}

function Tab({ unit, tab }: { unit: Unit; tab: string }) {
  const { uid, name } = unit;
  switch (tab) {
    case "flds":
      return <FolderContents key={uid} of="domain" uid={uid} name={name} domainId={uid} up={null} />;
    case "cams":
      return <DeviceList key={uid} name={name} where={{ domainId: uid }} />;
    case "srvs":
      return <DomainServers unit={unit} />;
    case "lists":
      return <ListsTab unit={unit} />;
    case "lic":
      return <LicenseTab unit={unit} />;
    case "topo":
      return <Topology unit={unit} />;
    default:
      return <GenTab unit={unit} />;
  }
}

/** Связь с доменом и сколько в нём камер без сигнала. */
function Notes({ unit }: { unit: Unit }) {
  const t = useT();
  const intl = useIntl();
  const sum = summaryOf(unit);
  if (unit.status?.link === "offline") return <div className="nt bk-warn">{t("tree.domainOffline")}</div>;
  if (!sum) return null;
  return (
    <div className="nt">
      {t("domain.summary", { ...sum, at: intl.formatTime(sum.at, { timeStyle: "medium" }) })}
      {!!sum.unread && (
        <>
          {" · "}
          <b>{t("domain.partial")}</b>
        </>
      )}
    </div>
  );
}
