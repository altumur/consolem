import type { KeyboardEvent, ReactNode, MouseEvent, RefObject } from "react";
import { clamp, HEIGHT, WIDTH, type Point } from "./geometry";

interface Props {
  label: string;
  className: string;
  /** Класс рисунка */
  overlay?: string;
  ref?: RefObject<HTMLDivElement | null>;
  /** hit — data-hit фигуры под мышью */
  onDown?: ((at: Point, hit: string | null) => void) | undefined;
  onMove?: ((at: Point) => void) | undefined;
  onUp?: (() => void) | undefined;
  onDouble?: (() => void) | undefined;
  onContext?: ((hit: string | null, at: Point) => void) | undefined;
  /** true — клавиша своя: дереву и странице она не нужна */
  onKey?: ((key: string, shift: boolean) => boolean) | undefined;
  /** Рисунок поверх кадра, 160 × 90 */
  children: ReactNode;
  /** Поверх рисунка */
  over?: ReactNode;
  /** Под рисунком: видео */
  behind?: ReactNode;
}

function pointOf(e: MouseEvent<HTMLElement>): Point {
  const box = e.currentTarget.getBoundingClientRect();
  return [clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height)];
}
const hitOf = (e: MouseEvent) => (e.target instanceof Element ? e.target.getAttribute("data-hit") : null);

/**
 * Кадр камеры, на котором рисуют мышью и клавишами.
 * Снимка камеры в контракте нет: без видео (behind) фон тёмный.
 */
export function FrameStage(props: Props) {
  const {
    label,
    className,
    overlay = "pm-ov",
    ref,
    onDown,
    onMove,
    onUp,
    onDouble,
    onContext,
    onKey,
    children,
    over,
    behind,
  } = props;
  return (
    <div
      ref={ref}
      className={`dw-stage ${className}`}
      tabIndex={0}
      role="application"
      aria-label={label}
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !onDown || e.target instanceof HTMLInputElement) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        const hit = hitOf(e);
        // Мышь ушла за край кадра — фигуру всё ещё тянут
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown(pointOf(e), hit);
      }}
      onPointerMove={(e) => onMove?.(pointOf(e))}
      onPointerUp={() => onUp?.()}
      onPointerCancel={() => onUp?.()}
      onDoubleClick={() => onDouble?.()}
      onContextMenu={(e) => {
        if (!onContext) return;
        e.preventDefault();
        onContext(hitOf(e), pointOf(e));
      }}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.target !== e.currentTarget || !onKey?.(e.key, e.shiftKey)) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {behind}
      <svg className={overlay} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
        {children}
      </svg>
      {over}
    </div>
  );
}
