import { Dialog as Base } from "@base-ui/react/dialog";
import { useEffect, type ReactNode, type RefObject } from "react";
import { createStore } from "zustand/vanilla";

/** Сколько окон открыто: вопрос своей страницы подсистемы не открывается поверх окна консоли. */
export const openDialogs = createStore<{ count: number }>(() => ({ count: 0 }));

interface Props {
  title: ReactNode;
  className?: string;
  /** "full" — почти на весь экран */
  wide?: boolean | "full";
  onClose: () => void;
  /** Щелчок мимо окна его не закрывает: выбранное не пропадёт случайно */
  firm?: boolean;
  /** Куда встаёт фокус; нет — на первый элемент окна */
  focus?: RefObject<HTMLElement | null>;
  /** Enter не на кнопке */
  onEnter?: () => void;
  foot: ReactNode;
  children: ReactNode;
}
/** Окно по центру. Esc и щелчок мимо закрывают его, фокус не уходит наружу и возвращается назад. */
export function Dialog(props: Props) {
  const { title, wide = false, className = "", onClose, firm = false, focus, onEnter, foot, children } = props;
  useEffect(() => {
    const add = (n: number) => openDialogs.setState((s) => ({ count: s.count + n }));
    add(1);
    return () => add(-1);
  }, []);
  return (
    <Base.Root
      open
      disablePointerDismissal={firm}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Base.Portal>
        <Base.Backdrop className="confirm open" style={{ padding: 0 }} />
        <Base.Viewport className="confirm open" style={{ background: "none" }}>
          <Base.Popup
            className={`cbox bbox ${wide === "full" ? "xp-zw" : wide ? "bbox-wide" : ""} ${className}`}
            onKeyDown={(e) => {
              const at = e.target instanceof HTMLElement && e.target.closest("button, a, textarea, select");
              if (e.key === "Enter" && !e.repeat && !at) onEnter?.();
            }}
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
