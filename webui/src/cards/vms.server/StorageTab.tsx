import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { UnitRow } from "../../tree/UnitRow";
import { ListCard } from "../../ui/ListCard";

/** Вкладка «Хранилище и запись». */
export function StorageTab({ unit }: { unit: Unit }) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const known = hasProfile(kinds, "vms.archive/1");
  const { data } = useQuery({ ...unitsQuery({ implements: "vms.archive/1", parentId: unit.uid }), enabled: known });
  const about = ({ kind, properties: { retentionDays: days } }: Unit) =>
    [text(kinds.get(kind)?.label), typeof days === "number" && t("server.days", { n: days })]
      .filter(Boolean)
      .join(" · ");
  return (
    <>
      <ListCard
        title={t("server.storages")}
        items={known ? data : []}
        keyOf={(a) => a.uid}
        text={(a) => [a.name, about(a)]}
        placeholder={t("domain.findStorage")}
        empty={t("server.noStorages")}
        row={(a) => <UnitRow unit={a} sub={about(a)} />}
      />
      <p className="sub">{t("server.storageNote")}</p>
    </>
  );
}
