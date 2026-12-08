import { useEffect, useState } from "react";
import { useStore } from "zustand";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Player } from "../../core/video/player";
import { useLiveWords } from "./useLiveWords";

interface Props {
  camera: Pick<Unit, "uid" | "status">;
  /** Со строкой состояния */
  said?: boolean;
}
/** Живое видео камеры под рисунком: идёт сразу, без звука. */
export function LiveVideo({ camera, said = false }: Props) {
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
  return (
    <>
      <video className="live-video" ref={attach} muted playsInline />
      {said
        ? allowed && <span className="live-note">{words}</span>
        : (failed || offline || !allowed) && <span className="live-note">{t("frame.noVideo")}</span>}
    </>
  );
}
