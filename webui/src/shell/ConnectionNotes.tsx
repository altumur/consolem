import { useEffect, useEffectEvent } from "react";
import { useStore } from "zustand";
import { loginPage } from "../core/api/loginPage";
import { apiStatus } from "../core/api/status";
import { useT } from "../core/i18n/I18n";
import { hideToast, toast } from "../ui/toasts";

/** Сессия кончилась или бэкенд запускается. */
export function ConnectionNotes() {
  const t = useT();
  const loggedOut = useStore(apiStatus, (s) => s.loggedOut);
  const starting = useStore(apiStatus, (s) => s.startingSec);
  const leave = useEffectEvent(() => {
    const page = loginPage();
    if (page === null) toast(t("head.loggedOut"));
    else location.assign(page);
  });
  useEffect(() => {
    if (loggedOut) leave();
  }, [loggedOut]);
  const tell = useEffectEvent((n: number) => toast(t("head.starting", { n })));
  // Новое число сменяет прежнее
  useEffect(() => {
    if (starting === null) return;
    const id = tell(starting);
    return () => {
      hideToast(id);
    };
  }, [starting]);
  return null;
}
