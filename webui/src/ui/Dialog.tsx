import { Dialog as Base } from "@base-ui/react/dialog";
import type { ReactNode } from "react";

interface Props {
  title: ReactNode;
  wide?: boolean;
  onClose: () => void;
  foot: ReactNode;
  children: ReactNode;
}
/** Окно по центру. Esc и щелчок мимо закрывают его, фокус не уходит наружу и возвращается назад. */
export function Dialog({ title, wide = false, onClose, foot, children }: Props) {
  return (
    <Base.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Base.Portal>
        <Base.Backdrop className="confirm open" style={{ padding: 0 }} />
        <Base.Viewport className="confirm open" style={{ background: "none" }}>
          <Base.Popup className={wide ? "cbox bbox bbox-wide" : "cbox bbox"}>
            <Base.Title className="chead" render={<div />}>
              {title}
            </Base.Title>
            <div className="cbody">{children}</div>
            <div className="cfoot">{foot}</div>
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  );
}
