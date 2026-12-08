import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import { Direction } from "../../form/detectors/Conditions";
import { type Settings } from "../../form/detectors/family";
import { ClassChips, Help, NumberRow } from "../../form/detectors/rows";
import type { Sub } from "../../form/detectors/shapes";
import { DrawButton, ShapeRows } from "../../form/detectors/ShapeRows";
import type { Frame } from "../../form/detectors/useFrame";
import { isLine } from "../../form/detectors/zones";
import type { FieldSchema } from "../../form/schema";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { num, UnattendedNote, TimeRows, SubSize, More } from "./SubParts";

export interface Props {
  sub: Sub;
  settings: Settings;
  schema: FieldSchema;
  frame: Frame;
  /** Открыть размер объекта у детектора */
  onSize: () => void;
}
/** Настройки поддетектора. */
export function SubEditor({ sub, settings, schema, frame, onSize }: Props) {
  const t = useT();
  const id = useId();
  const { values, set } = sub;
  const { locked } = settings;
  const kind = values["subdetectorKind"];
  const own = frame.shapes.filter((s) => s.owner === sub.id);
  const exclusions = `${sub.id}/x`;
  return (
    <>
      {kind === "abandoned" && <UnattendedNote settings={settings} />}
      <div className="dw-f">
        <label htmlFor={id}>{t("card.name")}</label>
        <input
          id={id}
          type="text"
          className="dw-txt"
          value={sub.name}
          disabled={locked}
          onChange={(e) => sub.rename(e.target.value)}
        />
      </div>
      {isLine(kind) ? (
        kind === "line" && (
          <Direction
            value={values["direction"]}
            help={t("det.sub.lineHelp")}
            disabled={locked}
            onChange={(v) => set("direction", v)}
          />
        )
      ) : (
        <div className="dw-f">
          <label>{t(kind === "a2a" || kind === "abandoned" ? "det.sub.areas" : "det.sub.area")}</label>
          <ShapeRows
            frame={frame}
            shapes={own}
            locked={locked}
            about={({ look }) => (look === "ex" ? t("det.sub.exAbout") : "")}
          />
          {kind === "abandoned" && !locked && (
            <div className="dw-row">
              <DrawButton frame={frame} what={exclusions} label={t("det.zone.addEx")} />
            </div>
          )}
        </div>
      )}
      {kind !== "line" && (
        <Help>
          {t(
            isLine(kind)
              ? "det.sub.lineHelp"
              : kind === "abandoned"
                ? "det.sub.areaExHelp"
                : kind === "a2a"
                  ? "det.sub.areas2Help"
                  : "det.sub.areaHelp",
          )}
        </Help>
      )}
      <TimeRows sub={sub} locked={locked} />
      {kind === "multi" && (
        <NumberRow
          label={t("det.sub.minObjects")}
          help={t("det.sub.minObjectsHelp")}
          min={1}
          max={100}
          disabled={locked}
          value={num(values["minObjects"], 3)}
          onChange={(v) => set("minObjects", v)}
        />
      )}
      {kind !== "mask" && (
        <>
          <div className="dw-f">
            <label>{t("det.classes")}</label>
            <ClassChips value={values["classes"]} disabled={locked} onChange={(v) => set("classes", v)} />
          </div>
          {schema.properties?.["objectSize"] && <SubSize sub={sub} settings={settings} onSize={onSize} />}
          <More sub={sub} locked={locked} />
        </>
      )}
      {!locked && (
        <div className="dw-row">
          <Button small onClick={sub.remove}>
            <Icon name="trash" />
            {t(sub.fresh ? "det.sub.drop" : "det.sub.remove")}
          </Button>
        </div>
      )}
    </>
  );
}
