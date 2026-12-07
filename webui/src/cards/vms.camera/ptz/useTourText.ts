import { useT } from "../../../core/i18n/I18n";
import { circleSec, type Tour, type TourProblem } from "./tours";

/** Тур словами. */
export function useTourText() {
  const t = useT();
  const time = (sec: number) => {
    const [m, s] = [Math.floor(sec / 60), sec % 60];
    if (!m) return t("cam.ptz.sec", { s });
    return s ? t("cam.ptz.minSec", { m, s }) : t("cam.ptz.min", { m });
  };
  const idle = (tour: Tour) =>
    tour.idleStartSec === undefined ? "" : t("cam.tour.idleAfter", { time: time(tour.idleStartSec) });
  return {
    time,
    /** «3 точки · круг 30 с · случайно · сам через 2 мин» */
    row: (tour: Tour) =>
      [
        t("cam.tour.points", { n: tour.steps.length }),
        t("cam.tour.circle", { time: time(circleSec(tour)) }),
        tour.order === "random" && t("cam.tour.random"),
        idle(tour),
      ]
        .filter(Boolean)
        .join(" · "),
    params: (tour: Tour) =>
      [
        t(tour.order === "random" ? "cam.tour.random" : "cam.tour.seq"),
        tour.pauseSec ? t("cam.tour.pauseText", { time: time(tour.pauseSec) }) : t("cam.tour.noPause"),
        tour.onManual === "stop"
          ? t("cam.tour.manualStop")
          : t(tour.resumeFrom === "first" ? "cam.tour.manualFirst" : "cam.tour.manualSame", {
              time: time(tour.resumeSec ?? 15),
            }),
        idle(tour),
      ]
        .filter(Boolean)
        .join(" · "),
    problem: (p: TourProblem) =>
      p.key === "noPreset" ? t("cam.tour.noPreset", { step: p.step, preset: p.preset }) : t(`cam.tour.${p.key}`),
  };
}
