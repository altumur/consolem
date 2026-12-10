import { useEffect } from "react";
import { leaveShow } from "../../../core/learn/mode";
import { closestAct } from "../../../ui/show/place";
import { topicOf, type ChapterId } from "../chapters";
import { TOPICS } from "../topics";
import { nextChapter, prevChapter, setSpeed, show, showFrom, SPEEDS } from "./player";

const KEYS: Record<string, string> = { Escape: "close", " ": "pause", ArrowRight: "next", ArrowLeft: "back" };
const MOUSE = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "contextmenu"];
const KEYBOARD = ["keydown", "keypress", "keyup"];

/**
 * На время показа мышь и клавиши — только его: нажатие мимо закрыло бы меню или окно, которое показывают.
 * Поэтому события ловим на window раньше всех. События самого показа не от человека (isTrusted), их пропускаем.
 */
export function useControls(chapter: ChapterId, all: boolean, on: boolean) {
  useEffect(() => {
    if (!on) return;
    const onMouse = (e: Event) => {
      if (!e.isTrusted) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const act = closestAct(e.target);
      if (e.type === "click" && act) run(act, chapter, all);
    };
    const onKey = (e: Event) => {
      if (!e.isTrusted || !(e instanceof KeyboardEvent)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.type !== "keydown") return;
      const speed = SPEEDS.find((v) => String(v) === e.key);
      if (speed) setSpeed(speed);
      const act = KEYS[e.key];
      if (act) run(act, chapter, all);
    };
    for (const type of MOUSE) window.addEventListener(type, onMouse, true);
    for (const type of KEYBOARD) window.addEventListener(type, onKey, true);
    return () => {
      for (const type of MOUSE) window.removeEventListener(type, onMouse, true);
      for (const type of KEYBOARD) window.removeEventListener(type, onKey, true);
    };
  }, [chapter, all, on]);
}

function run(act: string, chapter: ChapterId, all: boolean) {
  const { phase, step, paused } = show.getState();
  const next = nextChapter(chapter);
  const speed = SPEEDS.find((v) => act === `speed${v}`);
  if (speed) setSpeed(speed);
  if (act === "pause" && phase === "play") show.setState({ paused: !paused });
  if (act === "next" && phase === "play") show.setState({ skip: true });
  if ((act === "nextChapter" || (act === "next" && phase === "ended")) && next) showFrom(next, 0, true);
  if (act === "back" && step > 0 && phase !== "prepare") showFrom(chapter, step - 1, false);
  // Вся тема: с первого шага главы — на последний шаг прошлой, как в старой
  const prev = all && prevChapter(chapter);
  if (act === "back" && step === 0 && phase !== "prepare" && prev) showFrom(prev, TOPICS[prev].steps.length - 1, false);
  if (act === "again") showFrom(chapter, 0, true);
  if (act === "try") show.setState({ phase: "closed" });
  if (act === "close" || act === "exit") leaveShow(all ? topicOf(chapter) : chapter);
}
