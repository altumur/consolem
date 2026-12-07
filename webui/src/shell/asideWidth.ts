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
