import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { archiveSpec } from "../../form/storage/archive";
import { CamerasTable } from "../../form/storage/cameras/CamerasTable";
import { Choice } from "../../form/storage/inputs";
import { NewArchiveButton } from "../../form/storage/newArchive/NewArchiveButton";
import { useStorages } from "../../form/storage/useVolumes";
import { ListCard } from "../../ui/ListCard";
import { StorageRow } from "./StorageRow";

/** Вкладка «Хранилище и запись». */
export function StorageTab({ unit }: { unit: Unit }) {
  const t = useT();
  const { kinds } = useSystem();
  const known = hasProfile(kinds, "vms.archive/1");
  // Весь список системы: так порядок — как в дереве
  const all = useQuery({ ...unitsQuery({ implements: "vms.archive/1" }), enabled: known }).data;
  const data = all?.filter((a) => a.parentId === unit.uid);
  const { volumes } = useStorages(unit.domainId ?? null);
  const disks = (a: Unit) => volumes.filter((v) => v.parentId === a.uid).map((v) => v.properties["disk"]);
  return (
    <>
      <ListCard
        title={t("server.storages")}
        items={known ? data : []}
        keyOf={(a) => a.uid}
        text={(a) => [a.name, ...disks(a)]}
        placeholder={t("server.findStorage")}
        empty={t("server.noStorages")}
        noun={(n) => t("server.noun.storage", { n })}
        row={(a) => <StorageRow archive={a} volumes={volumes} />}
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
