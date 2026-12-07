import { useEffect, useEffectEvent } from "react";
import { useStore } from "zustand";
import { loginPage } from "../core/api/loginPage";
import { apiStatus } from "../core/api/status";
import { useT } from "../core/i18n/I18n";
import { toast } from "../ui/toasts";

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
  if (starting === null) return null;
  return (
    <div
      className="nt bk-warn"
      role="status"
      style={{ position: "fixed", insetBlockEnd: 16, insetInlineEnd: 16, zIndex: 80 }}
    >
      {t("head.starting", { n: starting })}
    </div>
  );
}
