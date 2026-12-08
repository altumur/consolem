import { Dialog as Base } from "@base-ui/react/dialog";
import { useEffect, type ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { openDialogs } from "./Dialog";
import { Icon } from "./Icon";

interface Props {
  title: string;
  className: string;
  onClose: () => void;
  foot: ReactNode;
  children: ReactNode;
}
/** Окно сбоку, поверх всех окон. */
export function Drawer({ title, className, onClose, foot, children }: Props) {
  const t = useT();
  useEffect(() => {
    const add = (n: number) => openDialogs.setState((s) => ({ count: s.count + n }));
    add(1);
    return () => add(-1);
  }, []);
  return (
    <Base.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Base.Portal>
        <Base.Viewport className="sp-mask open">
          <Base.Popup className={`dr ${className}`}>
            <div className="dh">
              <Base.Title render={<b />}>{title}</Base.Title>
              <button
                type="button"
                className="btn-icon"
                title={t("common.close")}
                aria-label={t("common.close")}
                onClick={onClose}
              >
                <Icon name="x" />
              </button>
            </div>
            <div className="db sp-db">{children}</div>
            <div className="df">{foot}</div>
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  );
}
