import { useEffect } from "react";
import { loginPage } from "../core/api/loginPage";
import { useWorkplace } from "../core/workplace";

const MINUTE = 60_000;

/** «Выйти из системы через»: оператор не трогает мышь и клавиши — консоль уходит на страницу входа. */
export function useIdleExit() {
  const minutes = Number(useWorkplace()["ses.logout"] ?? 0);
  useEffect(() => {
    const exit = loginPage();
    if (!minutes || exit === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        location.assign(exit);
      }, minutes * MINUTE);
    };
    const events = ["keydown", "pointerdown", "pointermove", "wheel"] as const;
    for (const e of events) window.addEventListener(e, wait, { passive: true });
    wait();
    return () => {
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, wait);
    };
  }, [minutes]);
}
