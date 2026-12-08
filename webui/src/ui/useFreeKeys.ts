import { useEffect, useEffectEvent } from "react";
import { openDialogs } from "./Dialog";

const FIELD = "input, textarea, select, [contenteditable=true]";
/** Здесь клавиши берёт сам элемент: кадр видео и его шкала, списки */
const OWN = ".vw-vid, [data-tl-bar], [role=slider], [role=listbox], [role=radiogroup], [role=grid]";
/** Поверх консоли открыто меню или окно */
const LAYER = "[role=menu], [role=dialog], [role=alertdialog], [aria-haspopup][data-popup-open]";
/** Поле общего поиска отдаёт дереву стрелки, когда его список закрыт, и F3 */
const SEARCH = "#gq";
const SEARCH_KEYS: ReadonlySet<string> = new Set(["ArrowDown", "ArrowUp", "F3"]);

/** Клавиши консоли. Не действуют в поле, в окне, в меню и там, где элемент взял клавишу сам. */
export function useFreeKeys(act: (e: KeyboardEvent) => void) {
  const run = useEffectEvent(act);
  useEffect(() => {
    let free = false;
    // Esc закроет меню раньше, чем событие дойдёт до окна: смотрим до него
    const before = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : document.body;
      const field = el.closest(FIELD);
      const typing = field !== null && !(field.matches(SEARCH) && SEARCH_KEYS.has(e.key));
      const layer = openDialogs.getState().count > 0 || document.querySelector(LAYER) !== null;
      free = !typing && !layer && (e.key === "Escape" || e.ctrlKey || e.altKey || e.metaKey || !el.closest(OWN));
    };
    const after = (e: KeyboardEvent) => {
      if (free && !e.defaultPrevented) run(e);
    };
    window.addEventListener("keydown", before, true);
    window.addEventListener("keydown", after);
    return () => {
      window.removeEventListener("keydown", before, true);
      window.removeEventListener("keydown", after);
    };
  }, []);
}
