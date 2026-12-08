import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { archiveSpec, useArchiveWords } from "../../form/storage/archive";
import { factsOf } from "../../form/storage/archiveFacts";
import { CamerasTable } from "../../form/storage/cameras/CamerasTable";
import { Choice } from "../../form/storage/inputs";
import { NewArchiveButton } from "../../form/storage/newArchive/NewArchive";
import { useSizeText } from "../../form/storage/size";
import { useStorages } from "../../form/storage/useVolumes";
import { UnitRow } from "../../tree/UnitRow";
import { ListCard } from "../../ui/ListCard";

/** Вкладка «Хранилище и запись». */
export function StorageTab({ unit }: { unit: Unit }) {
  const t = useT();
  const { kinds } = useSystem();
  const { kindFull } = useArchiveWords();
  const sizeText = useSizeText();
  const known = hasProfile(kinds, "vms.archive/1");
  const { data } = useQuery({ ...unitsQuery({ implements: "vms.archive/1", parentId: unit.uid }), enabled: known });
  const { volumes } = useStorages(unit.domainId ?? null);
  const about = (archive: Unit) => {
    const { sizeBytes, used } = factsOf(archive, volumes);
    const { provider, retentionDays: days } = archive.properties;
    return [
      kindFull(archive.kind, provider),
      sizeBytes > 0 && (used === null ? sizeText(sizeBytes) : t("astor.used", { n: used, size: sizeText(sizeBytes) })),
      typeof days === "number" && t("server.days", { n: days }),
    ]
      .filter(Boolean)
      .join(" · ");
  };
  return (
    <>
      <ListCard
        title={t("server.storages")}
        items={known ? data : []}
        keyOf={(a) => a.uid}
        text={(a) => [a.name, about(a)]}
        placeholder={t("domain.findStorage")}
        empty={t("server.noStorages")}
        noun={(n) => t("server.noun.storage", { n })}
        row={(a) => <UnitRow unit={a} sub={about(a)} />}
        actions={<NewArchiveButton place={unit} />}
      />
      <p className="sub">{t("server.storageNote")}</p>
      {known && data && <Recording unit={unit} archives={data} />}
    </>
  );
}

/** «Запись камер сервера»: камеры пишут в любое из его хранилищ. */
function Recording({ unit, archives }: { unit: Unit; archives: readonly Unit[] }) {
  const t = useT();
  const system = useSystem();
  const [picked, setPicked] = useState("");
  const targets = archives.filter(
    (a) => a.properties["admits"] !== false && archiveSpec(system, a.kind).recordModes.some((m) => m !== "backup"),
  );
  const first = targets.find((a) => a.uid === picked) ?? targets[0];
  return (
    <section className="card">
      <div className="ch">{t("server.records")}</div>
      <div className="cb">
        {targets.length > 1 && first && (
          <div className="g">
            <Choice
              label="acam.defaultTarget"
              value={first.uid}
              options={targets.map((a) => ({ id: a.uid, label: a.name }))}
              onChange={setPicked}
            />
          </div>
        )}
        {first ? (
          <CamerasTable place={unit} targets={[first.uid, ...targets.filter((a) => a !== first).map((a) => a.uid)]} />
        ) : (
          <p className="sub">{t("acam.noTargets")}</p>
        )}
      </div>
    </section>
  );
}
