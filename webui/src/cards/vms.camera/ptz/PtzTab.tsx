import { useRef } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import { useKept } from "../../../core/kept";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { EditSections, type EditSection } from "../../../form/EditSections";
import type { FieldSchema } from "../../../form/schema";
import { useCameraSections } from "../useCameraSections";
import { Icon } from "../../../ui/Icon";
import { ModeLine } from "../ModeLine";
import { useSendMode } from "../sendMode";
import { withAfter } from "../withAfter";
import { PtzControl, type SideTab } from "./PtzControl";
import { TagTrack, useBound, useTracking } from "./TagTrack";
import { readPresets } from "./tours";
import { usePtzDevice } from "./usePtzDevice";

/** Вкладка «PTZ»: поворот, пресеты, туры и слежение. */
export function PtzTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const { can } = useSystem();
  const [side, setSide] = useKept<SideTab>("ptz.side", "presets");
  const top = useRef<HTMLDivElement>(null);
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const device = usePtzDevice(unit, schema);
  const driver = useCameraSections(unit, schema, "ptz");
  const tracking = useTracking(unit);
  const bound = useBound(unit);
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
        <div className="cs-after">
          <p className="sub ptz-pt">
            {t("cam.ptz.patrol")}{" "}
            {live && hasTours && (
              <button type="button" className="lk" onClick={openTours}>
                {t("cam.ptz.openTours")}
              </button>
            )}
          </p>
        </div>,
      );
    return s.id === "group.camera.ptz.washWiper"
      ? withAfter(
          s,
          <WashNotes
            unit={unit}
            schema={schema}
            onSwitch={() => top.current?.scrollIntoView({ behavior: "smooth" })}
          />,
        )
      : s;
  });
  if (device) items.unshift(device);
  else if (!ptz) items.unshift({ id: "ptzdev", title: t("cam.ptz.device"), body: <p>{t("cam.ptz.none")}</p> });
  const note = !on ? (
    <div className="nt ptz-off">
      <Icon name="triangle-alert" />
      <span>{t("cam.ptz.offText")}</span>
    </div>
  ) : (
    !ptz && byPort && <div className="nt">{t("cam.ptz.later")}</div>
  );
  if (live)
    items.unshift({
      id: "control",
      title: t("cam.ptz.control"),
      plain: true,
      body: (
        <PtzControl key={unit.uid} unit={unit} hasTours={hasTours} tab={hasTours ? side : "presets"} onTab={setSide} />
      ),
    });
  else if (note) items.unshift({ id: "note", title: "", plain: true, body: note });
  if (ptz && schema.properties?.["tagTrack"]) {
    const sum = t("cam.track.sum", {
      mode: t(`cam.track.${tracking.mode ?? "off"}`),
      n: bound,
      all: tracking.overviews?.length ?? 0,
    });
    items.push({
      id: "track",
      title: t("cam.track"),
      sum,
      mark: (
        <span className="sub" style={{ fontWeight: 400 }}>
          {sum}
        </span>
      ),
      body: <TagTrack unit={unit} />,
    });
  }
  return (
    <div ref={top}>
      <ModeLine unit={unit} schema={schema} tab="ptz" />
      <EditSections unit={unit} page="camera.ptz" items={items} />
    </div>
  );
}

/** Омыватель и дворник: команда пресета без пресета или без записи в камеру не выполнится. */
function WashNotes({ unit, schema, onSwitch }: { unit: Unit; schema: FieldSchema; onSwitch: () => void }) {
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
  return (
    <div className="cs-after">
      <p className="sub">{t("cam.ptz.wash")}</p>
      {!on && (
        <p className="nt">
          <Icon name="triangle-alert" />
          <span>
            {t("cam.ptz.washSend")}{" "}
            <button type="button" className="lk" onClick={onSwitch}>
              {t("cam.ptz.toSwitch")}
            </button>
          </span>
        </p>
      )}
      {lost.map((n) => (
        <p key={n} className="nt">
          <Icon name="triangle-alert" />
          <span>{t("cam.ptz.washPreset", { n })}</span>
        </p>
      ))}
    </div>
  );
}
