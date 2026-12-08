import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { assist, keepWidth, setWidth, useAssist, WIDTH_MAX, WIDTH_MIN } from "./store";

const STEP = 20;

/** Край панели: тянут мышью или двигают стрелками. */
export function WidthGrip() {
  const t = useT();
  const width = useAssist((s) => s.width);
  const [active, setActive] = useState(false);
  const isRtl = (el: Element) => getComputedStyle(el).direction === "rtl";
  const done = () => {
    setActive(false);
    keepWidth();
  };
  return (
    <div
      className={active ? "asst-grip on" : "asst-grip"}
      role="separator"
      aria-orientation="vertical"
      aria-label={t("asst.width")}
      title={t("asst.widthHint")}
      aria-valuenow={width}
      aria-valuemin={WIDTH_MIN}
      aria-valuemax={WIDTH_MAX}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
      }}
      onPointerMove={(e) => {
        const box = e.currentTarget.parentElement?.getBoundingClientRect();
        if (active && box) setWidth(isRtl(e.currentTarget) ? e.clientX - box.left : box.right - e.clientX);
      }}
      onPointerUp={done}
      onPointerCancel={done}
      onKeyDown={(e) => {
        const by = e.key === "ArrowLeft" ? STEP : e.key === "ArrowRight" ? -STEP : 0;
        if (!by) return;
        e.preventDefault();
        setWidth(assist.getState().width + (isRtl(e.currentTarget) ? -by : by));
        keepWidth();
      }}
    />
  );
}
