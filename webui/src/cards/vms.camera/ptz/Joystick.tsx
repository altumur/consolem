import { useState, type PointerEvent } from "react";
import { same } from "../../../core/draft/draft";
import { useT } from "../../../core/i18n/I18n";
import { Icon } from "../../../ui/Icon";
import { keyMove, lensSpeed, pull, type Move } from "./lease";
import type { Mover } from "./useMove";

const DIRS = [
  ["up", 0, 1],
  ["upRight", 1, 1],
  ["right", 1, 0],
  ["downRight", 1, -1],
  ["down", 0, -1],
  ["downLeft", -1, -1],
  ["left", -1, 0],
  ["upLeft", -1, 1],
] as const;
/** Ход ручки, пикселей. */
const REACH = 45;

interface Props {
  mover: Mover;
  /** Скорость стрелок, 0…1 */
  speed: number;
  off: boolean;
}

/** Кнопка движения: держат — камера едет. */
const holdProps = ({ run, stop }: Mover, move: Move) => ({
  onPointerDown: (e: PointerEvent) => {
    e.stopPropagation();
    if (e.button === 0) run(move);
  },
  onPointerUp: stop,
  onPointerLeave: stop,
  onPointerCancel: stop,
});

/** Круг: ручку тянут, стрелки держат, с фокусом на круге — клавиши. */
export function Joystick({ mover, speed, off }: Props) {
  const t = useT();
  const { run, stop } = mover;
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const end = () => {
    setFrom(null);
    setAt({ x: 0, y: 0 });
    stop();
  };
  return (
    <div
      className={off ? "joy off" : "joy"}
      tabIndex={off ? -1 : 0}
      role="application"
      aria-label={t("cam.ptz.joystick")}
      title={t("cam.ptz.keys")}
      onKeyDown={(e) => {
        const move = keyMove(e.code, e.key, speed);
        if (!move) return;
        e.preventDefault();
        e.stopPropagation();
        if (!off && !e.repeat) run(move);
      }}
      onKeyUp={stop}
      onBlur={(e) => {
        // Нажали стрелку на круге — фокус ушёл на неё, а камера уже едет
        if (!e.currentTarget.contains(e.relatedTarget)) stop();
      }}
    >
      {DIRS.map(([id, x, y], i) => {
        const k = speed * (x && y ? Math.SQRT1_2 : 1);
        const move = { pan: Number((x * k).toFixed(2)), tilt: Number((y * k).toFixed(2)) };
        return (
          <button
            key={id}
            type="button"
            tabIndex={-1}
            className={!from && same(mover.move, move) ? "joy-dir on" : "joy-dir"}
            style={{ ["--a" as string]: `${i * 45}deg` }}
            aria-label={t(`cam.ptz.dir.${id}`)}
            title={t(`cam.ptz.dir.${id}`)}
            disabled={off}
            {...holdProps(mover, move)}
          >
            <span>
              <Icon name="chevron-right" size={18} />
            </span>
          </button>
        );
      })}
      <div className="joy-well">
        <button
          type="button"
          tabIndex={-1}
          className={from ? "joy-knob on" : "joy-knob"}
          style={{ transform: `translate(${at.x}px, ${at.y}px)`, touchAction: "none" }}
          aria-label={t("cam.ptz.knob")}
          title={t("cam.ptz.knobHint")}
          disabled={off}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setFrom({ x: e.clientX, y: e.clientY });
          }}
          onPointerMove={(e) => {
            if (!from) return;
            const [x, y] = [e.clientX - from.x, e.clientY - from.y];
            const k = REACH / Math.max(REACH, Math.hypot(x, y));
            setAt({ x: x * k, y: y * k });
            run(pull(x / REACH, y / REACH, 0.12));
          }}
          onPointerUp={end}
          onPointerCancel={end}
        />
      </div>
    </div>
  );
}

const LENS = [
  ["zoom", "zoomIn", "zoomOut"],
  ["focus", "focusNear", "focusFar"],
  ["iris", "irisOpen", "irisClose"],
] as const;

/** Зум, фокус и диафрагма. */
export function LensButtons({ mover, speed, off }: Props) {
  const t = useT();
  return (
    <div className="cv-zf">
      {LENS.map(([axis, more, less]) => (
        <div key={axis} className="cv-zf-g">
          <span>{t(`cam.ptz.${axis}`)}</span>
          <HoldButton mover={mover} off={off} label={more} move={{ [axis]: lensSpeed(speed) }} icon="plus" />
          <HoldButton mover={mover} off={off} label={less} move={{ [axis]: -lensSpeed(speed) }} icon="minus" />
        </div>
      ))}
    </div>
  );
}

interface HoldProps {
  mover: Mover;
  off?: boolean;
  label: (typeof LENS)[number][1 | 2];
  move: Move;
  icon: "plus" | "minus";
}
export function HoldButton({ mover, off = false, label, move, icon }: HoldProps) {
  const t = useT();
  return (
    <button
      type="button"
      tabIndex={-1}
      className={same(mover.move, move) ? "btn s cv-hold on" : "btn s cv-hold"}
      aria-label={t(`cam.ptz.${label}`)}
      title={t(`cam.ptz.${label}`)}
      disabled={off}
      {...holdProps(mover, move)}
    >
      <Icon name={icon} />
    </button>
  );
}
