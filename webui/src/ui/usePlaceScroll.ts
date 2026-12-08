import { useEffect, type RefObject } from "react";
import { nav } from "../core/nav/nav";

const WAIT_MS = 3000;

/** Прокрутка страницы: переход по ссылке её запоминает, «Назад» возвращает. */
export function usePlaceScroll(main: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const page = () => main.current?.querySelector(".sc");
    let frame = 0;
    const stop = () => cancelAnimationFrame(frame);
    // Страница дочитывает данные: ждём, пока она станет не короче
    const restore = (top: number, until: number) => {
      frame = requestAnimationFrame(() => {
        const el = page();
        if (el && el.scrollHeight - el.clientHeight >= top) el.scrollTop = top;
        else if (performance.now() < until) restore(top, until);
      });
    };
    const leave = nav.subscribe((now, before) => {
      if (now.flash !== before.flash) {
        stop();
        // На экране ещё прежняя страница
        nav.getState().amend(now.pos - 1, { scroll: page()?.scrollTop ?? 0 });
      } else if (now.pos !== before.pos && now.steps === before.steps) {
        stop();
        const top = now.steps[now.pos]?.scroll;
        if (top) restore(top, performance.now() + WAIT_MS);
      }
    });
    // Человек сам взялся за страницу
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("pointerdown", stop);
    return () => {
      leave();
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("pointerdown", stop);
    };
  }, [main]);
}
