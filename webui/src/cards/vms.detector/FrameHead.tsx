import { useEffect, useState, type KeyboardEvent } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { subColor, type Sub } from "../../form/detectors/shapes";
import type { Frame } from "../../form/detectors/useFrame";
import { LiveMark } from "../../form/frame/LiveVideo";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";

interface FocusProps {
  name: string;
  subs: readonly Sub[];
  /** undefined — открыт сам детектор, null — список поддетекторов */
  current: Sub | null | undefined;
  typeOf: (sub: Sub) => string;
  onPick: (sub: Sub | null) => void;
  /** Навели на чип: чьи зоны показать ярче */
  onHover: (owner: string | null) => void;
}
const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Чьи зоны на кадре яркие. */
export function Focus({ name, subs, current, typeOf, onPick, onHover }: FocusProps) {
  const t = useT();
  const all = [null, ...subs];
  // Открыт список поддетекторов — не выбран никто, с клавиатуры входят в первый поддетектор
  const at = current === undefined ? 0 : current ? all.indexOf(current) : 1;
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = STEPS[e.key];
    const edge = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
    if (step === undefined && edge === null) return;
    e.preventDefault();
    const next = edge ?? (at + (step ?? 0) + all.length) % all.length;
    onPick(all[next] ?? null);
    const button = e.currentTarget.children[next + 1];
    if (button instanceof HTMLElement) button.focus();
  };
  return (
    <div className="dw-focus" role="radiogroup" aria-label={t("det.focus")} onKeyDown={onKey}>
      <span className="sub dw-tools-l">{t("det.focus")}</span>
      {all.map((s, i) => {
        const on = i === at && current !== null;
        const off = s?.values["enabled"] === false;
        const owner = s?.id ?? "det";
        return (
          <button
            key={owner}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={i === at ? 0 : -1}
            className={["dw-fc", on && "on", off && "off"].filter(Boolean).join(" ")}
            title={s ? t("det.focus.sub", { type: typeOf(s) }) : t("det.focus.det")}
            onClick={() => onPick(s)}
            onMouseEnter={() => onHover(owner)}
            onMouseLeave={() => onHover(null)}
          >
            {on ? (
              <Icon name="check" size={12} />
            ) : (
              <i className="dw-tdot" style={{ background: s ? subColor(i - 1) : "var(--dw-in)" }} />
            )}
            <span>{s ? s.name : name}</span>
            {off && <span className="sub">{t("det.sub.offShort")}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Что рисуют сейчас. */
export function Drawing({ frame }: { frame: Frame }) {
  const t = useT();
  if (!frame.draw) return null;
  return (
    <>
      <span className="dw-drawing">
        <i className="dw-sw" style={{ background: frame.draw.color }} />
        <span>{t("det.drawing", { what: frame.draw.name })}</span>
      </span>
      <Button small onClick={() => frame.start(null)}>
        {t("common.undo")}
      </Button>
    </>
  );
}

/** Стоп-кадр: видео стоит, пока рисуют зону. */
export function FreezeButton({ frozen, onToggle }: { frozen: boolean; onToggle: () => void }) {
  const t = useT();
  return (
    <Button
      small
      className={frozen ? "dw-frz on" : "dw-frz"}
      aria-pressed={frozen}
      title={t(frozen ? "det.frame.resumeHint" : "det.frame.freezeHint")}
      onClick={onToggle}
    >
      <Icon name={frozen ? "play" : "pause"} />
      {t(frozen ? "det.frame.resume" : "det.frame.freeze")}
    </Button>
  );
}

/** Под кадром: живое или стоп-кадр и время кадра. */
export function PlayLine({ frozen }: { frozen: boolean }) {
  const intl = useIntl();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (frozen) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [frozen]);
  return (
    <div className="dw-play">
      <span className="dw-live">
        <LiveMark frozen={frozen} />
      </span>
      <b>{intl.formatTime(now, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</b>
    </div>
  );
}
