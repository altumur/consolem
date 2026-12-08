import { useEffect, useRef, useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { FrameStage } from "../../../form/frame/FrameStage";
import { HEIGHT, WIDTH, type Point } from "../../../form/frame/geometry";
import { HoldButton } from "./Joystick";
import { lensSpeed, pull } from "./lease";
import type { Mover } from "./useMove";

const WHEEL_MS = 350;
const DEAD = 0.08;

/** Кадр, по которому поворачивают: тянут — поворот, колесо — зум. */
export function PtzFrame({ mover, speed, off }: { mover: Mover; speed: number; off: boolean }) {
  const t = useT();
  const { run, stop } = mover;
  const [from, setFrom] = useState<Point | null>(null);
  const [to, setTo] = useState<Point | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const zoom = lensSpeed(speed);
  // React вешает колесо пассивным: страница прокручивалась бы вместе с зумом
  const wheel = useRef<(up: boolean) => void>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    wheel.current = (up) => {
      run({ zoom: up ? zoom : -zoom });
      clearTimeout(timer.current);
      timer.current = setTimeout(stop, WHEEL_MS);
    };
  });
  useEffect(() => {
    const node = stage.current;
    if (!node || off) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      wheel.current?.(e.deltaY < 0);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [off]);
  const end = () => {
    if (!from) return;
    setFrom(null);
    setTo(null);
    stop();
  };
  return (
    <FrameStage
      ref={stage}
      className="vid"
      label={t("cam.ptz.frame")}
      {...(!off && {
        onDown: (at) => {
          clearTimeout(timer.current);
          setFrom(at);
        },
        onMove: (at) => {
          if (!from) return;
          setTo(at);
          // Полный ход — половина высоты кадра
          const unit = HEIGHT / 2;
          const turn = pull(((at[0] - from[0]) * WIDTH) / unit, ((at[1] - from[1]) * HEIGHT) / unit, DEAD);
          // Нажатие без движения камеру не двигает
          if (turn.pan || turn.tilt || mover.move) run(turn);
        },
        onUp: end,
      })}
      over={
        !off && (
          <div className="cv-onvid" style={{ pointerEvents: "none" }}>
            <span className="cv-onvid-z" style={{ pointerEvents: "auto" }}>
              <HoldButton mover={mover} label="zoomIn" move={{ zoom }} icon="plus" />
              <HoldButton mover={mover} label="zoomOut" move={{ zoom: -zoom }} icon="minus" />
            </span>
          </div>
        )
      }
    >
      {from && to && (
        <g stroke="#fff" strokeWidth="0.8" fill="#fff" pointerEvents="none">
          <line x1={from[0] * WIDTH} y1={from[1] * HEIGHT} x2={to[0] * WIDTH} y2={to[1] * HEIGHT} />
          <circle cx={from[0] * WIDTH} cy={from[1] * HEIGHT} r="1.6" fill="none" />
          <circle cx={to[0] * WIDTH} cy={to[1] * HEIGHT} r="1.2" />
        </g>
      )}
    </FrameStage>
  );
}
