import { useState, type RefObject } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useT } from "../../../core/i18n/I18n";

/** Высота кадра: общая для всех камер до перезагрузки; null — по окну. */
export const frameHeight = createStore<{ height: number | null }>(() => ({ height: null }));
const MIN = 180;
const STEP = 40;
const setHeight = (height: number | null) =>
  frameHeight.setState({ height: height === null ? null : Math.max(MIN, Math.round(height)) });

/** Поля проигрывателя слева и справа от кадра */
const PADDING = 20;
/** Ручка под кадром. player — проигрыватель, кадр — его первый элемент. */
export function SizeHandle({ player }: { player: RefObject<HTMLDivElement | null> }) {
  const t = useT();
  const [start, setStart] = useState<{ y: number; height: number } | null>(null);
  const [told, setTold] = useState(false);
  const chosen = useStore(frameHeight, (s) => s.height);
  const height = () => player.current?.firstElementChild?.getBoundingClientRect().height ?? MIN;
  const set = (next: number) => {
    // Шире места кадр не станет
    setHeight(Math.min(next, (((player.current?.clientWidth ?? 0) - PADDING) * 9) / 16));
    setTold(true);
  };
  const reset = () => {
    setHeight(null);
    setTold(false);
  };
  const drop = () => {
    setStart(null);
    setTold(false);
  };
  return (
    <div
      className={start ? "vw-size on" : "vw-size"}
      role="separator"
      aria-orientation="horizontal"
      tabIndex={0}
      aria-label={t("view.size")}
      title={t("view.size.hint")}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setStart({ y: e.clientY, height: height() });
      }}
      onPointerMove={(e) => {
        if (start) set(start.height + e.clientY - start.y);
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onDoubleClick={reset}
      onBlur={() => setTold(false)}
      onKeyDown={(e) => {
        const keys: Record<string, () => void> = {
          ArrowUp: () => set(height() - STEP),
          ArrowDown: () => set(height() + STEP),
          Home: reset,
          Escape: reset,
        };
        if (!keys[e.key]) return;
        e.preventDefault();
        keys[e.key]?.();
      }}
    >
      <i aria-hidden="true" />
      {told && chosen !== null && <span className="vw-size-t">{`${Math.round((chosen * 16) / 9)} × ${chosen}`}</span>}
    </div>
  );
}
