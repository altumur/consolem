// Ключ общий с прежней консолью: выбор переживает переход на новую
const KEY = "kit-theme";
type Theme = "dark" | "light";

function set(value: Theme): Theme {
  document.documentElement.dataset["theme"] = value;
  return value;
}
export const theme = {
  get: (): Theme => (document.documentElement.dataset["theme"] === "light" ? "light" : "dark"),
  /** Тема прошлого раза: до первой отрисовки */
  restore() {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      // Хранилище браузера закрыто — тема по умолчанию
    }
    if (saved === "light" || saved === "dark") set(saved);
  },
  toggle(): Theme {
    const next = set(theme.get() === "light" ? "dark" : "light");
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Выбор живёт до перезагрузки
    }
    return next;
  },
};
