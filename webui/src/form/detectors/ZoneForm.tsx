import { useT } from "../../core/i18n/I18n";
import { Help } from "./rows";
import type { Shape } from "./useFrame";

const WAYS = ["none", "in", "out", "both"] as const;
interface Props {
  meta: NonNullable<Shape["meta"]>;
  /** Сколько точек у зоны детектирования; null — исключение или линия */
  polygon: number | null;
  locked: boolean;
}
/** Поля раскрытой зоны или линии. */
export function ZoneForm({ meta, polygon, locked }: Props) {
  const t = useT();
  const way = WAYS.find((w) => w === meta.crossing) ?? "none";
  const text = (name: "name" | "description", maxLength: number, placeholder?: string) => (
    <label className="dw-f">
      <span>{t(`det.zone.f.${name}`)}</span>
      <input
        type="text"
        className="dw-txt"
        maxLength={maxLength}
        value={meta[name]}
        placeholder={placeholder}
        disabled={locked}
        onChange={(e) => meta.set(name, e.target.value)}
      />
    </label>
  );
  return (
    <div className="dw-zf">
      {text("name", 64, meta.unnamed)}
      {text("description", 256)}
      {polygon !== null && (
        <>
          <label className="dw-f">
            <span>{t("det.zone.f.frontEdge")}</span>
            <select
              value={meta.frontEdge ?? ""}
              disabled={locked}
              onChange={(e) => meta.set("frontEdge", e.target.value === "" ? null : Number(e.target.value))}
            >
              <option value="">{t("value.none")}</option>
              {Array.from({ length: polygon }, (_, i) => (
                <option key={i} value={i}>
                  {t("det.zone.side", { from: i + 1, to: ((i + 1) % polygon) + 1 })}
                </option>
              ))}
            </select>
          </label>
          <Help>{t("det.zone.frontHelp")}</Help>
          <label className="dw-f">
            <span>{t("det.zone.f.crossing")}</span>
            <select
              value={way}
              disabled={locked}
              onChange={(e) => meta.set("crossing", e.target.value === "none" ? "" : e.target.value)}
            >
              {WAYS.map((w) => (
                <option key={w} value={w}>
                  {t(`det.cross.${w}`)}
                </option>
              ))}
            </select>
          </label>
          <Help>{t(`det.cross.help.${way}`)}</Help>
        </>
      )}
    </div>
  );
}
