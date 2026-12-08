import { useEffect, useState, type ReactNode } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Player } from "../../../core/video/player";
import { useLiveWords } from "../../../form/frame/useLiveWords";

/** Проигрыватель вкладки: без звука, он есть на «Просмотре». */
export function useTabPlayer(uid: string): Player {
  const [player] = useState(() => {
    const made = new Player(uid);
    made.toggleMute();
    return made;
  });
  return player;
}

interface Props {
  unit: Unit;
  player: Player;
  /** Поверх видео */
  children?: ReactNode;
}
/** Живое видео во вкладке настройки: идёт сразу. */
export function LiveFrame({ unit, player, children }: Props) {
  const { can } = useSystem();
  const words = useLiveWords(unit, player);
  const { attach } = player;
  const allowed = can("startUnitLive");
  const offline = unit.status?.link === "offline";
  useEffect(() => {
    if (allowed && !offline) player.watch();
  }, [player, allowed, offline]);
  return (
    <div className="vid live-frame">
      <video className="live-video" ref={attach} playsInline muted />
      {children}
      {allowed && <span className="live-note">{words}</span>}
    </div>
  );
}
