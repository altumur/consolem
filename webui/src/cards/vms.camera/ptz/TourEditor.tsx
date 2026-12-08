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
import { SpeedSelect, TourParams } from "./TourParams";

/** Начатая правка: какой тур открыли и какой он теперь. */
export interface TourEdit {
  start: Tour;
  tour: Tour;
  /** «Параметры тура» раскрыты */
  more?: boolean;
}
interface Props {
  unit: Unit;
  edit: TourEdit;
  onEdit: (edit: TourEdit | null) => void;
}
/** Редактор тура на месте пресетов: видео остаётся на экране. */
export function TourEditor({ unit, edit, onEdit }: Props) {
  const { start, tour, more = false } = edit;
  const t = useT();
  const text = useTourText();
  const tours = useTours(unit);
  const setTour = (next: Tour) => onEdit({ ...edit, tour: next });
  const onClose = () => onEdit(null);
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
            autoFocus={isNew && tour === start}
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
                  <Icon name="arrow-up" size={13} />
                </Button>
                <Button
                  small
                  className="btn-icon"
                  disabled={i === tour.steps.length - 1}
                  aria-label={t("cam.tour.down", { n: i + 1 })}
                  onClick={() => setTour(moveStep(tour, i, 1))}
                >
                  <Icon name="arrow-down" size={13} />
                </Button>
                <Button
                  small
                  className="btn-icon"
                  aria-label={t("cam.tour.removePoint", { n: i + 1 })}
                  onClick={() => setTour({ ...tour, steps: tour.steps.toSpliced(i, 1) })}
                >
                  <Icon name="x" size={13} />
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
            <Icon name="plus" size={13} />
            {t("cam.tour.point")}
          </Button>
          <span className="sub">{t("cam.tour.sum", { n: tour.steps.length, time: text.time(circleSec(tour)) })}</span>
        </div>
        <TourParams
          open={more}
          onOpen={(open) => onEdit({ ...edit, more: open })}
          tour={tour}
          others={tours.filter((x) => x.id !== tour.id)}
          onChange={setTour}
        />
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
