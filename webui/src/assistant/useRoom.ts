import { useEffect, type RefObject } from "react";
import { assist, dockPlace, useAssist } from "./store";

/** Измерить место справа от дерева: по нему панель встаёт рядом или поверх. Вернёт true — панель сужает рабочую область. */
export function useRoom(main: RefObject<HTMLElement | null>): boolean {
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    const measure = () => {
      const { left, right } = el.getBoundingClientRect();
      const room = getComputedStyle(el).direction === "rtl" ? right : window.innerWidth - left;
      assist.setState({ room: Math.round(room) });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [main]);
  return useAssist((s) => s.open && dockPlace(s) === "side");
}
