import { useEffect, useRef, useState } from "react";
import { useT } from "../core/i18n/I18n";
import { toast } from "../ui/toasts";
import type { Chat } from "./chat";
import { editChat } from "./store";

// Распознаёт служба браузера; описания API в TypeScript нет
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: { results: Iterable<{ 0: { transcript: string } }> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start(): void;
  abort(): void;
}
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}
const ERRORS = new Map([
  ["no-speech", "asst.mic.noSpeech"],
  ["not-allowed", "asst.mic.notAllowed"],
  ["service-not-allowed", "asst.mic.noService"],
  ["audio-capture", "asst.mic.noMic"],
  ["network", "asst.mic.network"],
] as const);

/** Сказать просьбу голосом: текст встаёт в поле, отправляет человек. */
export function useMic(chat: Chat) {
  const t = useT();
  const [active, setActive] = useState<Recognition | null>(null);
  const live = useRef<Recognition | null>(null);
  // Разговор ушёл с экрана: микрофон не слушает незаметно
  useEffect(() => () => live.current?.abort(), []);

  const stop = () => {
    live.current?.abort();
    live.current = null;
    setActive(null);
  };
  const Recognizer = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const start = () => {
    if (!Recognizer) return;
    const rec = new Recognizer();
    const before = chat.draft.trimEnd();
    rec.lang = document.documentElement.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = ({ results }) => {
      if (live.current !== rec) return;
      const said = [...results].map((r) => r[0].transcript).join("");
      editChat(chat.id, { draft: [before, said.trim()].filter(Boolean).join(" ") });
    };
    rec.onerror = ({ error }) => {
      const key = [...ERRORS].find(([code]) => code === error)?.[1];
      if (live.current === rec && error !== "aborted") toast(t(key ?? "asst.mic.failed"));
    };
    rec.onend = () => {
      if (live.current === rec) stop();
    };
    live.current = rec;
    setActive(rec);
    try {
      rec.start();
    } catch {
      stop();
      toast(t("asst.mic.failed"));
    }
  };
  return {
    on: active !== null,
    label: t(!Recognizer ? "asst.mic.none" : active ? "asst.mic.off" : "asst.mic.on"),
    toggle: Recognizer ? (active ? stop : start) : null,
    stop,
  };
}
