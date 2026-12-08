import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { useT } from "../core/i18n/I18n";
import { hideToast, toasts, type Toast } from "./toasts";

const SHOWN = 2;

/** Уведомления внизу экрана. count — сколько строк с отсчётом уже показал children. */
export function Toasts({ count = 0, children }: { count?: number; children?: ReactNode }) {
  const t = useT();
  const all = useStore(toasts, (s) => s.list);
  const list = all.filter((x) => !x.action);
  const hidden = Math.max(0, list.length - SHOWN);
  return (
    <>
      <div id="tst" role="status" aria-live="polite">
        {hidden > 0 && <div className="toast-more">{t("ui.toastMore", { n: hidden })}</div>}
        {list.slice(-SHOWN).map(({ id, text, count: times }) => (
          <div key={id} className="toast-i">
            <span className="toast-t">{text}</span>
            {times > 1 && <span className="toast-n">{t("ui.toastTimes", { n: times })}</span>}
          </div>
        ))}
      </div>
      {children}
      {all
        .filter((x) => x.action)
        .map((x, i) => (
          <ActionToast key={x.id} toast={x} place={count + i} />
        ))}
    </>
  );
}

/** Место строки с отсчётом: вторая — над первой. */
export const toastPlace = (place: number) => (place ? { bottom: 64 + place * 56 } : undefined);

/** Уведомление с кнопкой: под мышью отсчёт стоит. */
function ActionToast({ toast: { id, text, action }, place }: { toast: Toast; place: number }) {
  const t = useT();
  const [left, setLeft] = useState(action?.secs ?? ACTION_SECS);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(timer);
  }, [paused]);
  useEffect(() => {
    if (left <= 0) hideToast(id);
  }, [left, id]);
  return (
    <div
      className="ttu"
      role="status"
      style={toastPlace(place)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="ttu-msg">{text}</span>
      <span className="ttu-timer">
        <span className="ttu-left">{left}</span> {t("ui.sec")}
      </span>
      <button
        type="button"
        className="ttu-act"
        onClick={() => {
          hideToast(id);
          action?.run();
        }}
      >
        {action?.label}
      </button>
    </div>
  );
}
const ACTION_SECS = 10;
