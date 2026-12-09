import { useEffect, useState, type ReactNode } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Player } from "../../../core/video/player";
import { useLiveWords } from "../../../form/frame/useLiveWords";
import { useCameraParts } from "../useChildren";

// Проигрыватели вкладок по камерам: «Видео» и «PTZ» одной камеры смотрят одно подключение, как в старой
const shared = new Map<string, { player: Player; users: number }>();

/** Проигрыватель вкладки: без звука, он есть на «Просмотре». Другая вкладка той же камеры берёт тот же. */
export function useTabPlayer(uid: string): Player {
  const [player] = useState(() => {
    const was = shared.get(uid);
    if (was) return was.player;
    const made = new Player(uid);
    made.toggleMute();
    made.linger = true;
    shared.set(uid, { player: made, users: 0 });
    return made;
  });
  useEffect(() => {
    const entry = shared.get(uid) ?? { player, users: 0 };
    entry.users++;
    shared.set(uid, entry);
    return () => {
      entry.users--;
      // Вкладку сменили: новая возьмёт проигрыватель до конца задачи
      setTimeout(() => {
        if (!entry.users && shared.get(uid) === entry) shared.delete(uid);
      });
    };
  }, [uid, player]);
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
  // Первый живой поток — тот, что отмечен в «Поток в просмотре»; потоков ещё не прочитали — ждём
  const parts = useCameraParts(unit.uid);
  const first = parts?.streams.find((s) => s.status?.link !== "offline") ?? parts?.streams[0];
  const streamId = typeof first?.properties["streamId"] === "string" ? first.properties["streamId"] : "";
  const codec = typeof first?.properties["codec"] === "string" ? first.properties["codec"] : "";
  const ready = parts !== null;
  useEffect(() => {
    if (!allowed || offline || !ready) return;
    if (streamId) player.preferStream(streamId, codec ? [codec] : []);
    // Живое уже идёт с другой вкладки — не подключаться заново
    player.goLive();
  }, [player, allowed, offline, ready, streamId, codec]);
  return (
    <div className="vid live-frame">
      <video className="live-video" ref={attach} playsInline muted />
      {children}
      {allowed && <span className="live-note">{words}</span>}
    </div>
  );
}
