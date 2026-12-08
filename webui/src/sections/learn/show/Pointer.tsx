import { useEffect, useRef } from "react";
import { findElement } from "../../../ui/show/find";
import { dock, panelElement } from "../../../ui/show/place";
import { show, useShow } from "./player";

/** Курсор, рамка вокруг цели и место панели. Экран перерисовывается сам, поэтому место считаем каждый кадр. */
export function Pointer() {
  const cursor = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const pressing = useShow((s) => s.pressing);
  const speed = useShow((s) => s.speed);
  useEffect(() => {
    let frame = 0;
    let corner = 0;
    let path: string | null = null;
    let el: Element | null = null;
    const follow = () => {
      const { target } = show.getState();
      if (target !== path || !el?.isConnected) el = target === null ? null : findElement(target);
      path = target;
      const box = el?.getBoundingClientRect() ?? null;
      if (box && ring.current && cursor.current) {
        const { left, top, width, height } = box;
        ring.current.style.transform = `translate(${left - 4}px,${top - 4}px)`;
        ring.current.style.width = `${width + 8}px`;
        ring.current.style.height = `${height + 8}px`;
        const x = Math.min(left + Math.min(width / 2, 60), innerWidth - 24);
        const y = Math.min(top + Math.min(height / 2, 18), innerHeight - 24);
        cursor.current.style.transform = `translate(${x}px,${y}px)`;
      }
      if (ring.current) ring.current.style.opacity = box ? "1" : "0";
      const panel = panelElement();
      if (panel) corner = dock(panel, box, corner);
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <>
      <div ref={ring} className="tour-ring" />
      <div
        ref={cursor}
        className={pressing ? "tour-cur down" : "tour-cur"}
        style={{ transitionDuration: `${0.75 / speed}s` }}
      >
        <svg viewBox="0 0 22 22" aria-hidden="true">
          <path
            d="M4 2l13.5 11.2-6.3.5 3.6 6.9-2.7 1.4-3.6-7L4 19z"
            fill="#fff"
            stroke="#111"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="tour-block" />
    </>
  );
}
