import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { childrenQuery } from "../../core/units/queries";
import type { Settings } from "../../form/detectors/family";
import { Help, Section } from "../../form/detectors/rows";
import { useNames } from "../../form/RefField";
import { serverOf } from "./MainFields";

interface Props {
  unit: Unit;
  camera: Unit | null;
  settings: Settings;
}
/** Кто распознаёт лица: детектор или внешний сервер. */
export function Recognition({ unit, camera, settings: { values, has, set, locked } }: Props) {
  const t = useT();
  const id = useId();
  const server = serverOf(unit, camera);
  const { data } = useQuery({ ...childrenQuery(server ?? ""), enabled: server !== null });
  const now = typeof values["externalRecognizer"] === "string" ? values["externalRecognizer"] : "";
  const names = useNames(now ? [now] : []);
  if (!has("externalRecognizer")) return null;
  const list = (data ?? []).filter((u) => u.kind === "recognizer.ext");
  return (
    <Section title={t("det.recognition")}>
      <div className="dw-f">
        <label htmlFor={id}>{t("det.rec.label")}</label>
        <select
          id={id}
          value={now}
          disabled={locked}
          onChange={(e) => set("externalRecognizer", e.target.value || null)}
        >
          <option value="">{t("det.rec.own")}</option>
          {list.map((u) => (
            <option key={u.uid} value={u.uid}>
              {u.name}
            </option>
          ))}
          {now && !list.some((u) => u.uid === now) && <option value={now}>{names.get(now) ?? now}</option>}
        </select>
        <Help>{t(list.length ? "det.rec.help" : "det.rec.none")}</Help>
      </div>
    </Section>
  );
}
