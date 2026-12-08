import { useEffect, useId, useRef } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { same } from "../../core/draft/draft";
import { useT } from "../../core/i18n/I18n";
import { closeArea, context, down, key, move, up } from "../frame/areas";
import { FrameStage } from "../frame/FrameStage";
import { LiveVideo } from "../frame/LiveVideo";
import { Figure, SizeBox, Started } from "./figures";
import type { Size } from "./rows";
import { limitsOf, type Frame, type Shape } from "./useFrame";

interface Props {
  camera: Unit | null;
  frame: Frame;
  /** Чужие зоны: бледно, мышь их не берёт */
  pale?: readonly Shape[];
  /** Рамки размера объекта */
  size?: Size | null;
  hidden?: boolean;
  locked: boolean;
  /** Щёлкнули область, не сдвинув */
  onTap?: ((key: string) => void) | undefined;
}
/** Кадр камеры с зонами и линиями детектора. */
export function ZoneFrame({ camera, frame, pale = [], size = null, hidden = false, locked, onTap }: Props) {
  const t = useT();
  const hatch = useId();
  const stage = useRef<HTMLDivElement>(null);
  const { shapes, areas, draw, apply } = frame;
  const drawing = draw?.key;
  useEffect(() => {
    // Рисовать начинают кнопкой в панели, а Esc и Enter нужны кадру
    if (drawing) stage.current?.focus({ preventScroll: true });
  }, [drawing]);
  const limits = limitsOf(shapes);
  const finish = () => {
    const { drag, area } = areas;
    const tapped = drag?.what === "area" && area !== null && same(areas.areas[area], drag.was);
    apply(up(areas, limits));
    const shape = tapped ? shapes[area] : undefined;
    if (shape) onTap?.(shape.key);
  };
  const empty = hidden && !draw;
  return (
    <FrameStage
      ref={stage}
      behind={camera && <LiveVideo key={camera.uid} camera={camera} />}
      overlay="dw-ov"
      label={t("det.frame")}
      className={draw ? "draw" : ""}
      {...(!locked &&
        !empty && {
          onDown: (at, hit) => apply(down(areas, at, hit, limits)),
          onMove: (at) => apply(move(areas, at)),
          onUp: () => areas.drag && finish(),
          onDouble: () => apply(closeArea(areas, limits)),
          onContext: (hit, at) => apply(context(areas, hit, limits, at)),
          onKey: (name, shiftKey) => {
            const next = key(areas, name, shiftKey, limits);
            if (next) apply(next);
            return next !== null;
          },
        })}
    >
      <defs>
        <pattern id={hatch} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.2" height="3" fill="rgba(255,120,120,.55)" />
        </pattern>
      </defs>
      {!empty && pale.map((s) => <Figure key={s.key} shape={s} pale hatch={hatch} />)}
      {!empty &&
        shapes.map((s, i) => (
          <Figure
            key={s.key}
            shape={s}
            hatch={hatch}
            index={i}
            selected={frame.selected === s.key}
            point={frame.selected === s.key ? areas.point : null}
            handles={!draw && !locked}
          />
        ))}
      {size && <SizeBox at={0.5} size={size.max} label={t("det.size.max")} />}
      {size && <SizeBox at={0.15} size={size.min} label={t("det.size.min")} />}
      {draw && <Started areas={areas} color={draw.color} />}
    </FrameStage>
  );
}
