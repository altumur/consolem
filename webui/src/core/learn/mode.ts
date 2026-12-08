// Учебный режим — ?demo в адресе: консоль работает на встроенном сервере, настоящая система не участвует.
// ?demo&tour=<тема>&ch=<тема.глава>[&step=N][&all][&play] — показ главы; all — затем следующие главы темы.

const param = (name: string) => new URLSearchParams(location.search).get(name);

/** Нет обучения в сборке — available: false */
export const learnCatalog = __LEARN_CATALOG__;
export const learning = param("demo") !== null;

export interface ShowAddress {
  topic: string;
  chapter: string | null;
  /** С какого шага главы */
  step: number;
  /** Вся тема: глава за главой */
  all: boolean;
  /** Идти сразу, а не ждать на шаге */
  play: boolean;
}
export function showAddress(): ShowAddress | null {
  const topic = param("tour");
  if (!learning || !topic) return null;
  const step = Math.max(0, Math.trunc(Number(param("step"))) || 0);
  return { topic, chapter: param("ch"), step, all: param("all") !== null, play: param("play") !== null };
}

/** Адрес показа. Рабочие параметры (api, fixture…) в него не переходят. */
export function showUrl(to: Omit<ShowAddress, "topic"> & { topic: string }, page = location.href): string {
  const url = new URL(page);
  url.hash = "";
  url.search = "";
  const p = url.searchParams;
  p.set("demo", "");
  p.set("tour", to.topic);
  if (to.chapter) p.set("ch", to.chapter);
  if (to.step) p.set("step", String(to.step));
  if (to.all) p.set("all", "");
  if (to.play) p.set("play", "");
  return url.href;
}

const BACK = "tourBack";
/** Показ: страница загружается заново, на чистых учебных данных. */
export function startShow(topic: string, chapter: string | null) {
  try {
    const { origin, pathname, search } = location;
    if (!learning) sessionStorage.setItem(BACK, origin + pathname + search);
  } catch {
    // Выход вернёт на адрес без параметров
  }
  location.assign(showUrl({ topic, chapter, step: 0, all: chapter === null, play: true }));
}

/** Рабочий адрес, с которого начали показ. Чужой адрес не годится. */
export function backUrl(saved: string | null, page = location.href): URL {
  const here = new URL(page);
  const back = saved !== null && URL.canParse(saved) ? new URL(saved) : null;
  if (back?.origin === here.origin && back.pathname === here.pathname) return back;
  return new URL(here.pathname, here.origin);
}
/** Выход к работе, в «Обучение». Без записи в историю: «Назад» не запустит показ снова. */
export function leaveShow(topic = "home") {
  let saved: string | null = null;
  try {
    saved = sessionStorage.getItem(BACK);
    sessionStorage.removeItem(BACK);
  } catch {
    // Вернёмся на адрес без параметров
  }
  const url = backUrl(saved);
  url.hash = `learn=${topic}`;
  location.replace(url.href);
}
