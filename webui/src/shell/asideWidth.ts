// Ключ общий с прежней консолью
const KEY = "cfg.asideW";
const MIN = 400;
export const asideWidth = {
  min: MIN,
  read: (): number => {
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(KEY));
    } catch {
      // Хранилище браузера закрыто — ширина по умолчанию
    }
    const { innerWidth } = window;
    return Math.max(MIN, Math.min(Math.round(innerWidth / 2), saved || Math.round(innerWidth * 0.3)));
  },
  save: (px: number) => {
    try {
      localStorage.setItem(KEY, String(px));
    } catch {
      // Ширина живёт до перезагрузки
    }
  },
};

const RAIL = "cfg.railHidden";
/** Показаны ли разделы слева; ключ общий с прежней консолью. */
export const railShownKept = {
  read: (): boolean => {
    try {
      return localStorage.getItem(RAIL) !== "1";
    } catch {
      return true;
    }
  },
  save: (shown: boolean) => {
    try {
      localStorage.setItem(RAIL, shown ? "0" : "1");
    } catch {
      // Живёт до перезагрузки
    }
  },
};
