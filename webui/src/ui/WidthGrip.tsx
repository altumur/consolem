import { useState } from "react";

interface Props {
  label: string;
  title: string;
  min: number;
  /** Сколько можно занять, если у всей строки такая ширина */
  max: (total: number) => number;
  /** null — вернуть ширину по умолчанию */
  onWidth: (px: number | null) => void;
}
/** Граница столбца, который стоит перед ней: ширина в точках. */
export function WidthGrip({ label, title, min, max, onWidth }: Props) {
  const [active, setActive] = useState(false);
  const rtl = (el: Element) => getComputedStyle(el).direction === "rtl";
  const column = (el: Element) => el.previousElementSibling?.getBoundingClientRect() ?? new DOMRect();
  const put = (el: Element, px: number) => {
    const total = el.parentElement?.getBoundingClientRect().width ?? 0;
    onWidth(Math.round(Math.min(Math.max(min, max(total)), Math.max(min, px))));
  };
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
        const el = e.currentTarget;
        put(el, (rtl(el) ? column(el).right - e.clientX : e.clientX - column(el).left) - 6);
      }}
      onPointerUp={() => setActive(false)}
      onPointerCancel={() => setActive(false)}
      onKeyDown={(e) => {
        const by = e.key === "ArrowLeft" ? -20 : e.key === "ArrowRight" ? 20 : 0;
        if (!by) return;
        e.preventDefault();
        put(e.currentTarget, column(e.currentTarget).width + (rtl(e.currentTarget) ? -by : by));
      }}
      onDoubleClick={() => onWidth(null)}
    />
  );
}
