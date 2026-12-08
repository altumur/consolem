import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { archiveSpec, noCameras, useArchiveWords } from "../../form/storage/archive";
import { UnitLink } from "../../form/storage/UnitLink";

/** Камеры сюда не пишут: сказать об этом и показать, куда пишут. */
export function NoCameras({ unit }: { unit: Unit }) {
  const t = useT();
  const { kindFull } = useArchiveWords();
  const spec = archiveSpec(useSystem(), unit.kind);
  if (!noCameras(spec)) return null;
  const copies = !spec.admits;
  return (
    <div className="nt arch-nocams">
      <b>{copies ? t("arc.copies", { kind: kindFull(unit.kind, unit.properties["provider"]) }) : t("arc.noCams")}</b>
      <div>
        {t(copies ? "arc.copies.note" : "arc.noCams.note")}{" "}
        {unit.parentId !== null && (
          <UnitLink uid={unit.parentId} tab="disk">
            {t("arc.serverStorages")}
          </UnitLink>
        )}
      </div>
    </div>
  );
}
