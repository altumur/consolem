import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { JournalEvent, Unit } from "../../../core/api/gen/contract.schemas";
import { useStreamMessages } from "../../../core/units/Live";
import { unitQuery } from "../../../core/units/queries";
import type { Player } from "../../../core/video/player";

interface Title {
  lines: string[];
  color?: string | undefined;
  bg?: string | undefined;
}
/** Что говорит о титрах их источник (касса, ПО) */
interface TitleSource {
  words?: { msg: string; color?: string; bg?: string }[];
  overlayDurationSec?: number;
  overlayDelayMs?: number;
  overlays?: { cameraId: string }[];
}

/** Титры поверх живого: текст события, в кадр не вжигаются. */
export function Titles({ unit, player }: { unit: Unit; player: Player }) {
  const client = useQueryClient();
  const live = useStore(player.store, (s) => s.state === "live");
  const [title, setTitle] = useState<Title | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
  };
  useEffect(() => stop, []);
  const show = async (e: JournalEvent, lines: string[]) => {
    const source = e.deviceId ? await client.query(unitQuery(e.deviceId)).catch(() => null) : null;
    const about = (source?.properties ?? {}) as TitleSource;
    const own = [e.deviceId, e.cameraId, ...(about.overlays ?? []).map((o) => o.cameraId)].includes(unit.uid);
    if (!own) return;
    const word = about.words?.find((w) => w.msg === e.fields?.["word"]);
    stop();
    const delay = about.overlayDelayMs ?? 0;
    const hide = about.overlayDurationSec ?? 0;
    timers.current.push(setTimeout(() => setTitle({ lines, color: word?.color, bg: word?.bg }), delay));
    if (hide > 0) timers.current.push(setTimeout(() => setTitle(null), delay + hide * 1000));
  };
  useStreamMessages((m) => {
    if (!live || m.type !== "journal.event") return;
    const e = m.payload as unknown as JournalEvent;
    const lines = e.fields?.["lines"];
    if (e.kind === "text" && isLines(lines)) void show(e, lines);
  });
  if (!live || !title) return null;
  return (
    <div className="live-titles" style={{ color: title.color, background: title.bg }}>
      {title.lines.map((line, i) => (
        <div key={i}>{line}</div>
      ))}
    </div>
  );
}
const isLines = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string");
