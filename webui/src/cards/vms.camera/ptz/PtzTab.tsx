import { useRef, useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { EditSections, type EditSection } from "../../../form/EditSections";
import type { FieldSchema } from "../../../form/schema";
import { useSchemaSections } from "../../../form/schemaSections";
import { Icon } from "../../../ui/Icon";
import { ModeLine } from "../ModeLine";
import { useSendMode } from "../sendMode";
import { withAfter } from "../withAfter";
import { PtzControl, type SideTab } from "./PtzControl";
import { bound, TagTrack, useTracking } from "./TagTrack";
import { readPresets } from "./tours";
import { usePtzDevice } from "./usePtzDevice";

/** Вкладка «PTZ»: поворот, пресеты, туры и слежение. */
export function PtzTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const { can } = useSystem();
  const [side, setSide] = useState<SideTab>("presets");
  const top = useRef<HTMLDivElement>(null);
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const device = usePtzDevice(unit, schema);
  const driver = useSchemaSections(unit, schema, "tab.camera.ptz");
  const tracking = useTracking(unit);
  const ptz = unit.properties["ptz"] === true;
  const on = shown(unit, draft, ["properties", "ptzEnabled"]) !== false;
  const byPort = shown(unit, draft, ["properties", "ptzSource"]) === "port";
  const live = ptz && on && can("putUnitPtz");
  const hasTours = !!schema.properties?.["tours"];
  const openTours = () => {
    setSide("tours");
    top.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const items = driver.map((s): EditSection => {
    if (s.id === "group.camera.ptz")
      return withAfter(
        s,
        <p className="sub ptz-pt">
          {t("cam.ptz.patrol")}{" "}
          {live && hasTours && (
            <button type="button" className="lk" onClick={openTours}>
              {t("cam.ptz.openTours")}
            </button>
          )}
        </p>,
      );
    return s.id === "group.camera.ptz.washWiper" ? withAfter(s, <WashNotes unit={unit} schema={schema} />) : s;
  });
  if (device) items.unshift(device);
  if (ptz && schema.properties?.["tagTrack"])
    items.push({
      id: "track",
      title: t("cam.track"),
      sum: t("cam.track.sum", {
        mode: t(`cam.track.${tracking.mode ?? "off"}`),
        n: bound(tracking),
        all: tracking.overviews?.length ?? 0,
      }),
      body: <TagTrack unit={unit} />,
    });
  return (
    <>
      <ModeLine unit={unit} schema={schema} tab="ptz" />
      <div ref={top}>
        {live && <PtzControl key={unit.uid} unit={unit} hasTours={hasTours} tab={side} onTab={setSide} />}
      </div>
      {!on && (
        <div className="nt ptz-off">
          <Icon name="triangle-alert" />
          <span>{t("cam.ptz.offText")}</span>
        </div>
      )}
      {on && !ptz && byPort && <div className="nt">{t("cam.ptz.later")}</div>}
      {!device && !ptz && <p className="sub">{t("cam.ptz.none")}</p>}
      <EditSections unit={unit} page="camera.ptz" items={items} />
    </>
  );
}

/** Омыватель и дворник: команда пресета без пресета или без записи в камеру не выполнится. */
function WashNotes({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const { on } = useSendMode(unit);
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const presets = readPresets(unit.properties["presets"]);
  const lost = Object.entries(schema.properties ?? {})
    .filter(
      ([name, p]) => p["x-ui-group"]?.key === "group.camera.ptz.washWiper" && shown(unit, draft, ["properties", name]),
    )
    .map(([name]) => Number(name.replace(/\D/g, "")))
    .filter((n) => !presets.some((p) => p.n === n));
  const notes = [...(on ? [] : [t("cam.ptz.washSend")]), ...lost.map((n) => t("cam.ptz.washPreset", { n }))];
  return (
    <>
      <p className="sub">{t("cam.ptz.wash")}</p>
      {notes.map((note) => (
        <p key={note} className="nt">
          <Icon name="triangle-alert" />
          <span>{note}</span>
        </p>
      ))}
    </>
  );
}
