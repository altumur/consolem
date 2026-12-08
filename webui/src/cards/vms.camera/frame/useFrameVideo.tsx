import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { useT } from "../../../core/i18n/I18n";
import type { Player } from "../../../core/video/player";
import { Button } from "../../../ui/Button";
import { useTime } from "../view/time";

/** Видео под рисунком: стоп-кадр или живое. Поток — тот же, что у видео вкладки. */
export function useFrameVideo(player: Player): { video: ReactNode; tools: ReactNode; caption: ReactNode } {
  const t = useT();
  const time = useTime();
  const stream = useStore(player.store, (s) => s.stream);
  const [live, setLive] = useState(false);
  const [takenAt, setTakenAt] = useState<number | null>(null);
  const [take, setTake] = useState(0);
  const node = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = node.current;
    if (!el) return;
    // Поток кончился — остаётся последний кадр
    if (stream && el.srcObject !== stream) el.srcObject = stream;
    if (el.srcObject) el.play().catch(() => undefined);
  }, [stream, live, take]);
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
    tools: (
      <span className="ed-seg" role="group" aria-label={t("cam.frame.mode")}>
        {[false, true].map((on) => (
          <Button
            key={String(on)}
            small
            className={live === on ? "on" : ""}
            aria-pressed={live === on}
            disabled={on && !stream}
            onClick={() => setLive(on)}
          >
            {t(on ? "cam.frame.live" : "cam.frame.still")}
          </Button>
        ))}
      </span>
    ),
    caption: (
      <span className="sub">
        {live ? t("cam.frame.live") : t("cam.frame.still")}
        {!live && takenAt !== null && ` · ${time.clock(takenAt)}`}{" "}
        {!live && stream && (
          <button type="button" className="lk" onClick={() => setTake(take + 1)}>
            {t("cam.frame.take")}
          </button>
        )}
      </span>
    ),
  };
}
