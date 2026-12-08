import { useT } from "../../../core/i18n/I18n";
import { useLanguage } from "../../../core/i18n/language";
import { topicOf, type ChapterId } from "../chapters";
import { TOPICS } from "../topics";
import { nextChapter, SPEEDS, useShow } from "./player";

/** Подпись шага и кнопки. Нажатия ловит useControls: data-show называет действие. */
export function Panel({ chapter }: { chapter: ChapterId }) {
  const t = useT();
  const ru = useLanguage() === "ru";
  const { step, phase, paused, speed } = useShow((s) => s);
  const { steps } = TOPICS[chapter];
  const now = steps[step];
  const hasNext = nextChapter(chapter) !== null;
  const button = (act: string, label: string, primary = false, disabled = false) => (
    <button type="button" className={primary ? "btn pri s" : "btn s"} data-show={act} disabled={disabled}>
      {label}
    </button>
  );
  const ended = phase === "ended";
  if (phase === "broken")
    return (
      <div className="tour-panel" id="tourPanel" role="status" aria-live="polite" data-phase={phase}>
        <p className="tour-n">{t("learn.broken")}</p>
        <p className="tour-say">{t("learn.brokenWhy")}</p>
        <div className="tour-btns">
          {button("again", t("learn.again"))}
          {button("close", t("common.close"), true)}
        </div>
      </div>
    );
  return (
    <div className="tour-panel" id="tourPanel" role="status" aria-live="polite" data-phase={phase} data-step={step}>
      <p className="tour-ti">
        {t(`learn.t.${topicOf(chapter)}`)} · {t(`learn.t.${chapter}`)}
      </p>
      <div className="tour-top">
        <p className="tour-n">{phase === "prepare" ? "" : t("learn.stepOf", { n: step + 1, all: steps.length })}</p>
        <div className="tour-speed" role="group" aria-label={t("learn.speed")}>
          {SPEEDS.map((v) => (
            <button key={v} type="button" aria-pressed={v === speed} data-show={`speed${v}`}>
              ×{v}
            </button>
          ))}
        </div>
      </div>
      <div className="tour-bar">
        <i style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>
      <p className="tour-say">{phase === "prepare" ? t("learn.prepare") : ru ? now?.ru : now?.en}</p>
      {ended && <p className="tour-hint">{t(hasNext ? "learn.chapterEnd" : "learn.topicEnd")}</p>}
      <div className="tour-btns">
        {button("back", t("common.back"), false, step === 0 || phase === "prepare")}
        {ended ? button("again", t("learn.again")) : button("pause", t(paused ? "learn.resume" : "learn.pause"))}
        {ended && button("try", t("learn.try"))}
        {!ended && button("next", t("learn.next"))}
        {ended && hasNext && button("nextChapter", t("learn.nextChapter"), true)}
        {button("close", t("common.close"))}
      </div>
    </div>
  );
}
