import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import type { Player } from "../../../core/video/player";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { useTime } from "../../../form/frame/time";

interface Frame {
  video: ReactNode;
  /** «Стоп-кадр» и «Живое видео» */
  modes: ReactNode;
  /** «Стоп-кадр · 12:30:05» */
  caption: ReactNode;
  /** «Взять новый кадр»; у живого видео его нет */
  take: (label: string, title: string) => ReactNode;
  offline: boolean;
}
/** Видео под рисунком: стоп-кадр или живое. Поток — тот же, что у видео вкладки. */
export function useFrameVideo(player: Player, unit: Unit): Frame {
  const t = useT();
  const time = useTime();
  const stream = useStore(player.store, (s) => s.stream);
  const [live, setLive] = useState(false);
  const [takenAt, setTakenAt] = useState<number | null>(null);
  const [taken, setTaken] = useState(0);
  const node = useRef<HTMLVideoElement>(null);
  const offline = unit.status?.link === "offline";
  useEffect(() => {
    const el = node.current;
    if (!el) return;
    // Поток кончился — остаётся последний кадр
    if (stream && el.srcObject !== stream) el.srcObject = stream;
    if (el.srcObject) el.play().catch(() => undefined);
  }, [stream, live, taken]);
  return {
    video: (
      <div className="ed-back">
        <video
          ref={node}
          muted
          playsInline
          onTimeUpdate={(e) => {
            if (live || e.currentTarget.paused) return;
            e.currentTarget.pause();
            setTakenAt(Date.now());
          }}
        />
      </div>
    ),
    modes: (
      <span className="ed-seg" role="group" aria-label={t("cam.frame.mode")}>
        {[false, true].map((on) => (
          <Button
            key={String(on)}
            small
            className={live === on ? "on" : ""}
            aria-pressed={live === on}
            disabled={on && offline}
            title={on && offline ? t("cam.frame.offline") : undefined}
            onClick={() => setLive(on)}
          >
            {t(on ? "cam.frame.live" : "cam.frame.still")}
          </Button>
        ))}
      </span>
    ),
    caption: (
      <>
        {live ? t("cam.frame.live") : t("cam.frame.still")}
        {!live && takenAt !== null && <span>{` · ${time.clock(takenAt)}`}</span>}
      </>
    ),
    take: (label, title) =>
      !live && (
        <Button
          small
          disabled={offline}
          title={offline ? t("cam.frame.offline") : title}
          onClick={() => setTaken(taken + 1)}
        >
          <Icon name="refresh-cw" />
          {label}
        </Button>
      ),
    offline,
  };
}
