import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { LinkBadge } from "../../form/LinkBadge";
import { useDomainFacts } from "../../tree/domainFacts";
import { UnitRow } from "../../tree/UnitRow";
import { CopyChip } from "../../ui/CopyChip";
import { ListCard } from "../../ui/ListCard";

/** Вкладка «Серверы»: серверы и сетевые хранилища домена. */
export function DomainServers({ unit }: { unit: Unit }) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const { storages } = useDomainFacts(unit.uid);
  return (
    <>
      <ServerList unit={unit} />
      {hasProfile(kinds, "vms.archive/1") && (
        <ListCard
          title={t("domain.storageList")}
          items={storages}
          keyOf={(a) => a.uid}
          text={(a) => [a.name]}
          placeholder={t("domain.findStorage")}
          empty={t("domain.noStorages")}
          row={(a) => <UnitRow unit={a} sub={text(kinds.get(a.kind)?.label)} />}
        />
      )}
    </>
  );
}

export function ServerList({ unit }: { unit: Unit }) {
  const t = useT();
  const { servers } = useDomainFacts(unit.uid);
  return (
    <ListCard
      title={t("domain.serverList")}
      items={servers}
      keyOf={(s) => s.uid}
      text={(s) => [s.name, s.properties["ip"]]}
      placeholder={t("server.find")}
      empty={t("domain.noServers")}
      row={(s) => {
        const ip = s.properties["ip"];
        return (
          <UnitRow unit={s}>
            <LinkBadge unit={s} of="server" />
            {typeof ip === "string" && ip && <CopyChip value={ip} />}
          </UnitRow>
        );
      }}
    />
  );
}
