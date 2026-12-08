import { useEffect, useState } from "react";
import { useStore } from "zustand";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Player } from "../../core/video/player";
import { Icon } from "../../ui/Icon";
import { useLiveWords } from "./useLiveWords";

interface Props {
  camera: Pick<Unit, "uid" | "status">;
  /** Со строкой состояния */
  said?: boolean;
  /** Стоп-кадр */
  frozen?: boolean;
  /** Сказать на кадре, что это живое видео */
  tag?: boolean;
}
/** Живое видео камеры под рисунком: идёт сразу, без звука. */
export function LiveVideo({ camera, said = false, frozen = false, tag = false }: Props) {
  const { uid, status } = camera;
  const t = useT();
  const allowed = useSystem().can("startUnitLive");
  const [player] = useState(() => {
    const made = new Player(uid);
    made.toggleMute();
    return made;
  });
  const { attach } = player;
  const words = useLiveWords(camera, player);
  const failed = useStore(player.store, (s) => s.state === "refused" || s.state === "lost");
  const offline = status?.link === "offline";
  useEffect(() => {
    if (allowed && !offline) player.watch();
  }, [player, allowed, offline]);
  useEffect(() => {
    if (player.store.getState().paused !== frozen) player.toggle();
  }, [player, frozen]);
  const off = failed || offline || !allowed;
  return (
    <>
      <video className="live-video" ref={attach} muted playsInline />
      {said
        ? allowed && <span className="live-note">{words}</span>
        : off && <span className="live-note">{t("frame.noVideo")}</span>}
      {tag && !off && (
        <span className="dw-tag">
          <LiveMark frozen={frozen} />
        </span>
      )}
    </>
  );
}

export function LiveMark({ frozen }: { frozen: boolean }) {
  const t = useT();
  return (
    <>
      {frozen ? <Icon name="pause" size={12} /> : <i className="dw-rec" />}
      {t(frozen ? "det.frame.freeze" : "det.frame.live")}
    </>
  );
}
