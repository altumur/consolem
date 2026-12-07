import { useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { same } from "../../../core/draft/draft";
import { editUnit } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { NumberBox } from "./NumberBox";
import { TOURS, useTours } from "./TourList";
import { addStep, circleSec, moveStep, putTour, readPresets, tourProblems, type Step, type Tour } from "./tours";
import { useTourText } from "./useTourText";

const SPEEDS = [
  [25, "slow"],
  [50, "medium"],
  [100, "fast"],
] as const;

/** Редактор тура на месте пресетов: видео остаётся на экране. */
export function TourEditor({ unit, start, onClose }: { unit: Unit; start: Tour; onClose: () => void }) {
  const t = useT();
  const text = useTourText();
  const tours = useTours(unit);
  const [tour, setTour] = useState(start);
  const [asking, setAsking] = useState(false);
  const presets = readPresets(unit.properties["presets"]);
  const problems = tourProblems(tour, presets);
  const max = unit.properties["tourStepsMax"];
  const full = typeof max === "number" && tour.steps.length >= max;
  const isNew = !tours.some((x) => x.id === tour.id);
  const close = () => {
    if (same(tour, start)) onClose();
    else setAsking(true);
  };
  const save = () => {
    editUnit(unit, TOURS, putTour(tours, tour));
    toast(t("cam.tour.added", { name: tour.name.trim() }));
    onClose();
  };
  const setStep = (i: number, step: Step) => setTour({ ...tour, steps: tour.steps.with(i, step) });
  return (
    <section className="cv-sec cv-pre cv-ed">
      <div className="cv-te" style={{ overflowY: "auto" }}>
        <div className="cv-te-h">
          <button type="button" className="lk" onClick={close}>
            <Icon name="chevron-left" size={13} />
            {t("cam.tour.list")}
          </button>
          <input
            value={tour.name}
            aria-label={t("cam.tour.name")}
            autoFocus={isNew}
            onChange={(e) => setTour({ ...tour, name: e.target.value })}
          />
        </div>
        <div className="cv-ts-hd" aria-hidden="true">
          <span />
          <span>{t("cam.tour.preset")}</span>
          <span>{t("cam.tour.dwell")}</span>
          <span>{t("cam.tour.speed")}</span>
          <span />
        </div>
        <ol className="cv-ts">
          {tour.steps.map((step, i) => (
            <li key={i}>
              <span className="cv-ts-no">{i + 1}</span>
              <select
                aria-label={t("cam.tour.presetOf", { n: i + 1 })}
                value={step.preset}
                onChange={(e) => setStep(i, { ...step, preset: Number(e.target.value) })}
              >
                {presets.map((p) => (
                  <option key={p.n} value={p.n}>{`${p.n} · ${p.name || t("cam.ptz.preset", { n: p.n })}`}</option>
                ))}
                {!presets.some((p) => p.n === step.preset) && (
                  <option value={step.preset}>{t("cam.tour.lostPreset", { n: step.preset })}</option>
                )}
              </select>
              <NumberBox
                value={step.dwellSec}
                min={1}
                max={3600}
                unit={t("cam.ptz.secUnit")}
                label={t("cam.tour.dwellOf", { n: i + 1 })}
                onChange={(dwellSec) => setStep(i, { ...step, dwellSec })}
              />
              <SpeedSelect step={step} label={t("cam.tour.speedOf", { n: i + 1 })} onChange={(s) => setStep(i, s)} />
              <span className="cv-ts-mv">
                <Button
                  small
                  className="btn-icon"
                  disabled={i === 0}
                  aria-label={t("cam.tour.up", { n: i + 1 })}
                  onClick={() => setTour(moveStep(tour, i, -1))}
                >
                  <Icon name="chevron-up" />
                </Button>
                <Button
                  small
                  className="btn-icon"
                  disabled={i === tour.steps.length - 1}
                  aria-label={t("cam.tour.down", { n: i + 1 })}
                  onClick={() => setTour(moveStep(tour, i, 1))}
                >
                  <Icon name="chevron-down" />
                </Button>
                <Button
                  small
                  className="btn-icon"
                  aria-label={t("cam.tour.removePoint", { n: i + 1 })}
                  onClick={() => setTour({ ...tour, steps: tour.steps.toSpliced(i, 1) })}
                >
                  <Icon name="x" />
                </Button>
              </span>
            </li>
          ))}
        </ol>
        <div className="cv-ts-foot">
          <Button
            small
            className="cv-ts-add"
            disabled={full || !presets.length}
            title={full ? t("cam.tour.maxPoints", { n: max }) : undefined}
            onClick={() => setTour(addStep(tour, presets))}
          >
            <Icon name="plus" />
            {t("cam.tour.point")}
          </Button>
          <span className="sub">{t("cam.tour.sum", { n: tour.steps.length, time: text.time(circleSec(tour)) })}</span>
        </div>
        <TourParams tour={tour} others={tours.filter((x) => x.id !== tour.id)} onChange={setTour} />
        {problems.length > 0 && (
          <ul className="cv-warn">
            {problems.map((p) => (
              <li key={text.problem(p)}>{text.problem(p)}</li>
            ))}
          </ul>
        )}
        <div className="cv-te-f">
          <span className="cv-h-sp" />
          <Button small onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button small primary disabled={problems.length > 0} onClick={save}>
            {t("sections.toPlan")}
          </Button>
        </div>
      </div>
      {asking && (
        <Confirm
          title={t("cam.tour.closeAsk")}
          action={t("cam.tour.closeGo")}
          onConfirm={onClose}
          onClose={() => setAsking(false)}
        >
          {t("cam.tour.closeText")}
        </Confirm>
      )}
    </section>
  );
}

function SpeedSelect({ step, label, onChange }: { step: Step; label: string; onChange: (s: Step) => void }) {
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
function TourParams({ tour, others, onChange }: ParamsProps) {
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
