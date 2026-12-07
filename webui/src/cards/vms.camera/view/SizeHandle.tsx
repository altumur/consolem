import { useState, type RefObject } from "react";
import { createStore } from "zustand/vanilla";
import { useT } from "../../../core/i18n/I18n";

/** Высота кадра: общая для всех камер до перезагрузки; null — по окну. */
export const frameHeight = createStore<{ height: number | null }>(() => ({ height: null }));
const MIN = 180;
const STEP = 40;
const setHeight = (height: number | null) =>
  frameHeight.setState({ height: height === null ? null : Math.max(MIN, Math.round(height)) });

/** Ручка под кадром. frame — место, где кадр: его высоту и ширину меряем. */
export function SizeHandle({ frame }: { frame: RefObject<HTMLDivElement | null> }) {
  const t = useT();
  const [start, setStart] = useState<{ y: number; height: number } | null>(null);
  const height = () => frame.current?.firstElementChild?.clientHeight ?? MIN;
  // Шире места кадр не станет
  const set = (next: number) => setHeight(Math.min(next, ((frame.current?.clientWidth ?? 0) * 9) / 16));
  return (
    <div
      className={start ? "vw-size on" : "vw-size"}
      role="separator"
      aria-orientation="horizontal"
      tabIndex={0}
      aria-label={t("view.size")}
      title={t("view.size.hint")}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setStart({ y: e.clientY, height: height() });
      }}
      onPointerMove={(e) => {
        if (start) set(start.height + e.clientY - start.y);
      }}
      onPointerUp={() => setStart(null)}
      onPointerCancel={() => setStart(null)}
      onDoubleClick={() => setHeight(null)}
      onKeyDown={(e) => {
        const keys: Record<string, () => void> = {
          ArrowUp: () => set(height() - STEP),
          ArrowDown: () => set(height() + STEP),
          Home: () => setHeight(null),
          Escape: () => setHeight(null),
        };
        if (!keys[e.key]) return;
        e.preventDefault();
        keys[e.key]?.();
      }}
    >
      <i aria-hidden="true" />
    </div>
  );
}
