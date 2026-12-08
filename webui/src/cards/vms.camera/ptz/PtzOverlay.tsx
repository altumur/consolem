import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import { useT } from "../../../core/i18n/I18n";
import { HoldButton } from "./Joystick";
import { lensSpeed, pull, type Move } from "./lease";
import type { Mover } from "./useMove";

const WHEEL_MS = 350;
const SCROLL_MS = 300;
const DEAD = 0.08;

interface Props {
  mover: Mover;
  /** От 0 до 1 */
  speed: number;
}
interface Drag {
  from: readonly [number, number];
  to: readonly [number, number];
  /** Полный ход: половина меньшей стороны кадра */
  reach: number;
}

/** Поворот на видео: тянут — поворот, колесо — зум. Лежит поверх кадра. */
export function PtzOverlay({ mover, speed }: Props) {
  const t = useT();
  const { move, run, stop } = mover;
  const [drag, setDrag] = useState<Drag | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const zoom = lensSpeed(speed);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const zooming = useRef<Move>(undefined);
  // Пока колесо докручивалось, могли нажать кнопку: её движение не наше
  const stopWheel = useEffectEvent(() => {
    if (move === zooming.current) stop();
  });
  const onWheel = useEffectEvent((e: WheelEvent, scrolledAt: number) => {
    if (!e.deltaY) return;
    const own = move !== null && move === zooming.current;
    // Колесо прокручивало страницу и доехало до кадра: прокручивает дальше, а не зумит
    if (!own && e.timeStamp - scrolledAt < SCROLL_MS) return;
    e.preventDefault();
    // Камеру уже ведут мышью или кнопкой
    if (drag || (move && !own)) return;
    zooming.current = { zoom: e.deltaY < 0 ? zoom : -zoom };
    run(zooming.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => stopWheel(), WHEEL_MS);
  });
  // React вешает колесо пассивным: страница прокручивалась бы вместе с зумом
  useEffect(() => {
    const node = box.current;
    if (!node) return undefined;
    let scrolledAt = -Infinity;
    const onScroll = () => {
      scrolledAt = performance.now();
    };
    const listener = (e: WheelEvent) => onWheel(e, scrolledAt);
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    node.addEventListener("wheel", listener, { passive: false });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      node.removeEventListener("wheel", listener);
      clearTimeout(timer.current);
    };
  }, []);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    clearTimeout(timer.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const at = [e.clientX - left, e.clientY - top] as const;
    setDrag({ from: at, to: at, reach: Math.max(40, Math.min(width, height) / 2) });
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const { left, top } = e.currentTarget.getBoundingClientRect();
    const { from, reach } = drag;
    const to = [e.clientX - left, e.clientY - top] as const;
    setDrag({ ...drag, to });
    const turn = pull((to[0] - from[0]) / reach, (to[1] - from[1]) / reach, DEAD);
    // Нажатие без движения камеру не двигает
    if (turn.pan || turn.tilt || mover.move) run(turn);
  };
  const end = () => {
    if (!drag) return;
    setDrag(null);
    stop();
  };
  return (
    <div
      ref={box}
      className={drag ? "cv-onvid on" : "cv-onvid"}
      role="application"
      aria-label={t("cam.ptz.frame")}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {drag && <Arrow from={drag.from} to={drag.to} />}
      <span className="cv-onvid-hint">{t("cam.ptz.frameHint")}</span>
      <span className="cv-onvid-z">
        <HoldButton mover={mover} label="zoomIn" move={{ zoom }} icon="plus" />
        <HoldButton mover={mover} label="zoomOut" move={{ zoom: -zoom }} icon="minus" />
      </span>
    </div>
  );
}

const HEAD = 10;
/** Куда тянут: короткий ход — только точка нажатия. */
function Arrow({ from: [x0, y0], to: [x1, y1] }: Pick<Drag, "from" | "to">) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const [ux, uy] = [(x1 - x0) / length, (y1 - y0) / length];
  const wing = (side: number) =>
    `${x1 - HEAD * (1.4 * ux + 0.8 * side * uy)},${y1 - HEAD * (1.4 * uy - 0.8 * side * ux)}`;
  return (
    <svg className="cv-onvid-arr" aria-hidden="true">
      <g>
        <circle cx={x0} cy={y0} r="7" />
        {length >= HEAD && (
          <>
            <line x1={x0 + ux * 7} y1={y0 + uy * 7} x2={x1 - ux * HEAD} y2={y1 - uy * HEAD} />
            <polygon points={`${x1},${y1} ${wing(1)} ${wing(-1)}`} />
          </>
        )}
      </g>
    </svg>
  );
}
