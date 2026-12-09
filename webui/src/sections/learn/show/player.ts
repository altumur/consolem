import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { showAddress, showUrl, type ShowAddress } from "../../../core/learn/mode";
import { nav } from "../../../core/nav/nav";
import { perform, sleep, waitElement, type Act } from "../../../ui/show/act";
import { CHAPTERS, topicOf, type ChapterId } from "../chapters";
import { readTime, TOPICS, type Step } from "../topics";

export const SPEEDS = [1, 2, 4, 8];
const SPEED = "tourSpeed";
/** Пауза после действия: консоль успевает ответить */
const SETTLE = 200;

interface Show {
  started: boolean;
  /** Номер шага главы */
  step: number;
  phase: "prepare" | "play" | "ended" | "broken" | "closed";
  paused: boolean;
  speed: number;
  /** Что обвести и куда ведёт курсор */
  target: string | null;
  pressing: boolean;
  /** «Дальше»: не ждать */
  skip: boolean;
}
export const show = createStore<Show>(() => ({
  started: false,
  step: 0,
  phase: "prepare",
  paused: false,
  speed: savedSpeed(),
  target: null,
  pressing: false,
  skip: false,
}));
export const useShow = <T>(pick: (s: Show) => T) => useStore(show, pick);

function savedSpeed(): number {
  const saved = Number(sessionStorage.getItem(SPEED));
  return SPEEDS.includes(saved) ? saved : 1;
}
export function setSpeed(speed: number) {
  sessionStorage.setItem(SPEED, String(speed));
  show.setState({ speed });
}

/** Глава из адреса страницы. Вся тема — с первой главы; такой главы нет — null. */
export function openChapter(address: ShowAddress | null): ChapterId | null {
  if (!address) return null;
  const { topic, chapter } = address;
  return CHAPTERS.find((id) => (chapter ? id === chapter : true) && topicOf(id) === topic) ?? null;
}
export function nextChapter(id: ChapterId): ChapterId | null {
  const next = CHAPTERS[CHAPTERS.indexOf(id) + 1];
  return next && topicOf(next) === topicOf(id) ? next : null;
}

export function prevChapter(id: ChapterId): ChapterId | null {
  const prev = CHAPTERS[CHAPTERS.indexOf(id) - 1];
  return prev && topicOf(prev) === topicOf(id) ? prev : null;
}
/** Вся тема подряд — шаги считаются по теме, как в старой: «Шаг 8 из 30». */
export function topicCount(chapter: ChapterId): { before: number; total: number } {
  const own = CHAPTERS.filter((id) => topicOf(id) === topicOf(chapter));
  const len = (id: ChapterId) => TOPICS[id].steps.length;
  const before = own.slice(0, own.indexOf(chapter)).reduce((n, id) => n + len(id), 0);
  return { before, total: own.reduce((n, id) => n + len(id), 0) };
}

/** Показ с другого места — перезагрузка: данные снова чистые. */
export function showFrom(chapter: ChapterId, step: number, play: boolean) {
  const all = showAddress()?.all ?? false;
  location.assign(showUrl({ topic: topicOf(chapter), chapter, step, all, play }));
}

/** Шаги от чистых данных до начала главы: она может продолжать предыдущие. */
function stepsBefore(chapter: ChapterId): { open: ChapterId; steps: Step[] } {
  const steps: Step[] = [];
  for (let at = CHAPTERS.indexOf(chapter); at >= 0; at--) {
    const id = CHAPTERS[at];
    if (!id) break;
    if (id !== chapter) steps.unshift(...TOPICS[id].steps);
    if (TOPICS[id].open) return { open: id, steps };
  }
  throw new Error(`Глава ${chapter} ни с чего не начинается`);
}

const isOver = () => show.getState().phase === "closed";

export async function play(chapter: ChapterId, from: number, paused: boolean): Promise<void> {
  // StrictMode зовёт дважды, а показ на странице один
  if (show.getState().started) return;
  show.setState({ started: true });
  const { steps } = TOPICS[chapter];
  const start = Math.min(from, steps.length - 1);
  try {
    const before = stepsBefore(chapter);
    const place = TOPICS[before.open].open;
    if (place) nav.getState().go(place);
    for (const step of [...before.steps, ...steps.slice(0, start)]) {
      for (const act of actsOf(step)) await quick(act);
      if (isOver()) return;
    }
    show.setState({ phase: "play", paused, step: start });
    for (const [i, step] of steps.entries()) {
      if (i < start) continue;
      await present(step, i, i === steps.length - 1);
      if (isOver()) return;
    }
    const next = nextChapter(chapter);
    if (showAddress()?.all && next) {
      const last = steps.at(-1);
      if (last) await hold(readTime(last));
      if (!isOver()) showFrom(next, 0, true);
    } else show.setState({ phase: "ended", paused: false });
  } catch (error) {
    console.error(error);
    show.setState({ phase: "broken", target: null });
  }
}

const actsOf = ({ before = [], ...s }: Step): Act[] => [
  ...before,
  ...(s.at !== undefined && s.do ? [{ at: s.at, do: s.do, text: s.text }] : []),
];
async function quick(act: Act) {
  await perform(act);
  await sleep(SETTLE);
}

async function present(step: Step, i: number, last: boolean) {
  for (const act of step.before ?? []) await quick(act);
  if (step.at !== undefined) (await waitElement(step.at, !!step.do)).scrollIntoView({ block: "nearest" });
  // Подпись и рамка — вместе, когда элемент уже на экране
  show.setState({ step: i, target: step.at ?? null });
  // Действие последнего шага делает следующая глава
  if (last) return;
  await hold(readTime(step));
  if (step.at === undefined || !step.do || isOver()) return;
  const { speed } = show.getState();
  show.setState({ pressing: true });
  await sleep(150 / speed);
  show.setState({ pressing: false });
  await perform({ at: step.at, do: step.do, text: step.text }, 40 / speed);
  await sleep(Math.max(SETTLE, 400 / speed));
}

/** Ждать, уважая паузу и «Дальше». */
async function hold(ms: number) {
  for (let left = ms; left > 0 || show.getState().paused;) {
    await sleep(50);
    const { paused, speed, skip } = show.getState();
    if (skip || isOver()) break;
    if (!paused) left -= 50 * speed;
  }
  show.setState({ skip: false });
}
