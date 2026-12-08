import { useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { Icon } from "../../../ui/Icon";
import { NumberBox } from "./NumberBox";
import { type Step, type Tour } from "./tours";
import { useTourText } from "./useTourText";

const SPEEDS = [
  [25, "slow"],
  [50, "medium"],
  [100, "fast"],
] as const;

export function SpeedSelect({ step, label, onChange }: { step: Step; label: string; onChange: (s: Step) => void }) {
  const t = useT();
  const { speed, ...rest } = step;
  return (
    <select
      aria-label={label}
      value={speed ?? ""}
      onChange={(e) => onChange(e.target.value ? { ...rest, speed: Number(e.target.value) } : rest)}
    >
      <option value="">{t("cam.tour.speed.camera")}</option>
      {SPEEDS.map(([value, key]) => (
        <option key={key} value={value}>
          {t(`cam.tour.speed.${key}`)}
        </option>
      ))}
      {speed !== undefined && !SPEEDS.some(([v]) => v === speed) && <option value={speed}>{`${speed} %`}</option>}
    </select>
  );
}

interface ParamsProps {
  tour: Tour;
  others: Tour[];
  onChange: (tour: Tour) => void;
}
export function TourParams({ tour, others, onChange }: ParamsProps) {
  const t = useT();
  const text = useTourText();
  const [open, setOpen] = useState(false);
  const { idleStartSec: idle, ...noIdle } = tour;
  const sec = t("cam.ptz.secUnit");
  const replaced = others.find((x) => x.idleStartSec !== undefined);
  return (
    <div className={open ? "cv-te-more open" : "cv-te-more"}>
      <button type="button" className="cv-te-mh" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="chevron-right" />
        <span>
          <b>{t("cam.tour.params")}</b>
          <small>{text.params(tour)}</small>
        </span>
      </button>
      <div className="cv-te-mb" inert={!open}>
        <div className="cv-te-mi">
          <div className="cv-te-g">
            <label>
              {t("cam.tour.order")}
              <select
                value={tour.order ?? "seq"}
                onChange={(e) => onChange({ ...tour, order: e.target.value === "random" ? "random" : "seq" })}
              >
                <option value="seq">{t("cam.tour.seq")}</option>
                <option value="random">{t("cam.tour.random")}</option>
              </select>
            </label>
            <label>
              {t("cam.tour.pause")}
              <NumberBox
                value={tour.pauseSec ?? 0}
                min={0}
                unit={sec}
                onChange={(pauseSec) => onChange({ ...tour, pauseSec })}
              />
            </label>
            <label>
              {t("cam.tour.manual")}
              <select
                value={tour.onManual ?? "pause"}
                onChange={(e) => onChange({ ...tour, onManual: e.target.value === "stop" ? "stop" : "pause" })}
              >
                <option value="pause">{t("cam.tour.manual.pause")}</option>
                <option value="stop">{t("cam.tour.manual.stop")}</option>
              </select>
            </label>
            {tour.onManual !== "stop" && (
              <>
                <label>
                  {t("cam.tour.resume")}
                  <NumberBox
                    value={tour.resumeSec ?? 15}
                    min={5}
                    unit={sec}
                    onChange={(resumeSec) => onChange({ ...tour, resumeSec })}
                  />
                </label>
                <label>
                  {t("cam.tour.from")}
                  <select
                    value={tour.resumeFrom ?? "same"}
                    onChange={(e) => onChange({ ...tour, resumeFrom: e.target.value === "first" ? "first" : "same" })}
                  >
                    <option value="same">{t("cam.tour.from.same")}</option>
                    <option value="first">{t("cam.tour.from.first")}</option>
                  </select>
                </label>
              </>
            )}
            <label className="cv-te-idle">
              <span className="cv-chk">
                <input
                  type="checkbox"
                  checked={idle !== undefined}
                  onChange={(e) => onChange(e.target.checked ? { ...tour, idleStartSec: 120 } : noIdle)}
                />
                {t("cam.tour.idle")}
              </span>
            </label>
            {idle !== undefined && (
              <label>
                {t("cam.tour.idleSec")}
                <NumberBox
                  value={idle}
                  min={10}
                  unit={sec}
                  onChange={(idleStartSec) => onChange({ ...tour, idleStartSec })}
                />
              </label>
            )}
            {idle !== undefined && replaced && (
              <p className="sub cv-te-note">{t("cam.tour.idleOther", { name: replaced.name })}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
