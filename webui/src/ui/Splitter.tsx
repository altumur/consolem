import { useState } from "react";

interface Props {
  label: string;
  min: number;
  /** Ширина левой части, пока край тянут */
  onWidth: (px: number) => void;
  onDone: () => void;
}
/** Край панели, которая стоит перед ним: тянут мышью или двигают стрелками. */
export function Splitter({ label, min, onWidth, onDone }: Props) {
  const [active, setActive] = useState(false);
  const pane = (el: Element) => el.previousElementSibling?.getBoundingClientRect() ?? new DOMRect();
  const rtl = (el: Element) => getComputedStyle(el).direction === "rtl";
  const clamp = (px: number) => Math.max(min, Math.min(Math.round(window.innerWidth / 2), Math.round(px)));
  return (
    <div
      className={active ? "rsz on" : "rsz"}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
      }}
      onPointerMove={(e) => {
        if (!active) return;
        const box = pane(e.currentTarget);
        onWidth(clamp(rtl(e.currentTarget) ? box.right - e.clientX : e.clientX - box.left));
      }}
      onPointerUp={() => {
        setActive(false);
        onDone();
      }}
      onKeyDown={(e) => {
        const by = e.key === "ArrowRight" ? 16 : e.key === "ArrowLeft" ? -16 : 0;
        if (!by) return;
        e.preventDefault();
        onWidth(clamp(pane(e.currentTarget).width + (rtl(e.currentTarget) ? -by : by)));
        onDone();
      }}
    />
  );
}
