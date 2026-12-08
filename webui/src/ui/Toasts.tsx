import type { ReactNode } from "react";
import { useStore } from "zustand";
import { useT } from "../core/i18n/I18n";
import { Button } from "./Button";
import { hideToast, toasts } from "./toasts";

const SHOWN = 2;

export function Toasts({ children }: { children?: ReactNode }) {
  const t = useT();
  const list = useStore(toasts, (s) => s.list);
  const hidden = Math.max(0, list.length - SHOWN);
  return (
    <div id="tst" role="status" aria-live="polite">
      {children}
      {hidden > 0 && <div className="toast-more">{t("ui.toastMore", { n: hidden })}</div>}
      {list.slice(-SHOWN).map(({ id, text, count, action }) => (
        <div key={id} className="toast-i" style={{ pointerEvents: "auto" }}>
          <span className="toast-t">{text}</span>
          {count > 1 && <span className="toast-n">{t("ui.toastTimes", { n: count })}</span>}{" "}
          {action && (
            <Button
              small
              onClick={() => {
                hideToast(id);
                action.run();
              }}
            >
              {action.label}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
