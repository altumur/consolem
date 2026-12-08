import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useEdgeDevices } from "../../form/storage/useEdgeDevices";
import { GenTab } from "./GenTab";
import { RepTab } from "./RepTab";

export function EdgeCard({ unit, tab }: { unit: Unit; tab: string }) {
  const t = useT();
  const { list, ready } = useEdgeDevices([unit]);
  const [device] = list;
  if (tab === "gen") return <GenTab unit={unit} device={device} />;
  if (!device || !ready) return <p className="sub">{t("common.loading")}</p>;
  return <RepTab key={unit.uid} device={device} />;
}
