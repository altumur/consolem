import { Dialog as Base } from "@base-ui/react/dialog";
import { useEffect, type ReactNode, type RefObject } from "react";
import { createStore } from "zustand/vanilla";

/** Сколько окон открыто: вопрос своей страницы подсистемы не открывается поверх окна консоли. */
export const openDialogs = createStore<{ count: number }>(() => ({ count: 0 }));

interface Props {
  title: ReactNode;
  /** "full" — почти на весь экран */
  wide?: boolean | "full";
  onClose: () => void;
  /** Куда встаёт фокус; нет — на первый элемент окна */
  focus?: RefObject<HTMLElement | null>;
  foot: ReactNode;
  children: ReactNode;
}
/** Окно по центру. Esc и щелчок мимо закрывают его, фокус не уходит наружу и возвращается назад. */
export function Dialog({ title, wide = false, onClose, focus, foot, children }: Props) {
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
        <Base.Backdrop className="confirm open" style={{ padding: 0 }} />
        <Base.Viewport className="confirm open" style={{ background: "none" }}>
          <Base.Popup
            className={wide === "full" ? "cbox bbox xp-zw" : wide ? "cbox bbox bbox-wide" : "cbox bbox"}
            {...(focus && { initialFocus: focus })}
          >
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
