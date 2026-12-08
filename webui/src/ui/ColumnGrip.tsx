import { useState } from "react";

interface Props {
  label: string;
  title: string;
  /** Доля ширины, которую занимает столбец после границы */
  onShare: (share: number) => void;
  onReset: () => void;
}
const MIN = 0.15;
const MAX = 0.8;

/** Граница столбца, который стоит после неё. Двойной щелчок возвращает ширину по умолчанию. */
export function ColumnGrip({ label, title, onShare, onReset }: Props) {
  const [active, setActive] = useState(false);
  const rtl = (el: Element) => getComputedStyle(el).direction === "rtl";
  const grid = (el: Element) => el.parentElement?.getBoundingClientRect() ?? new DOMRect(0, 0, 1, 1);
  const put = (share: number) => onShare(Math.min(MAX, Math.max(MIN, share)));
  return (
    <div
      className={active ? "dw-grip on" : "dw-grip"}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      title={title}
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus();
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
      }}
      onPointerMove={(e) => {
        if (!active) return;
        const box = grid(e.currentTarget);
        put((rtl(e.currentTarget) ? e.clientX - box.left : box.right - e.clientX) / box.width);
      }}
      onPointerUp={() => setActive(false)}
      onPointerCancel={() => setActive(false)}
      onKeyDown={(e) => {
        const by = e.key === "ArrowLeft" ? 0.02 : e.key === "ArrowRight" ? -0.02 : 0;
        if (!by) return;
        e.preventDefault();
        const width = e.currentTarget.nextElementSibling?.getBoundingClientRect().width ?? 0;
        put(width / grid(e.currentTarget).width + (rtl(e.currentTarget) ? -by : by));
      }}
      onDoubleClick={onReset}
    />
  );
}
