import type { Unit } from "../../core/api/gen/contract.schemas";
import { useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { ConfigNote } from "./config/ConfigNote";

/** «Сервер записи» идёт мимо операции; сброс и загрузка настроек. */
export function PlanNote({ unit }: { unit: Unit }) {
  const t = useT();
  const target = useDrafts((s) => s.steps[unit.uid]?.some((x) => x.alone));
  return (
    <>
      {target && <p className="sub">{t("rec.target.noUndo")}</p>}
      <ConfigNote uid={unit.uid} />
    </>
  );
}
