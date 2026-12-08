import { useState, type PointerEvent } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Icon } from "../../../ui/Icon";
import { clamp, type Point } from "../../frame/geometry";
import { LiveVideo } from "../../frame/LiveVideo";
import type { Zone, ZoneShape } from "./zone";

interface Props {
  camera: Unit;
  zone: Zone | null;
  /** Что рисуют; null — не рисуют */
  shape: ZoneShape | null;
  /** Точки начатого многоугольника */
  points: readonly Point[];
  onPoints: (points: readonly Point[]) => void;
  onZone: (zone: Zone) => void;
  frozen: boolean;
  hidden: boolean;
}
const round = (v: number) => Number(clamp(v).toFixed(4));
function pointOf(e: PointerEvent): Point {
  const box = e.currentTarget.getBoundingClientRect();
  return [round((e.clientX - box.left) / box.width), round((e.clientY - box.top) / box.height)];
}
const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Кадр камеры, на котором рисуют зону: прямоугольник и линию тянут, у многоугольника ставят точки. */
export function ZoneCanvas({ camera, zone, shape, points, onPoints, onZone, frozen, hidden }: Props) {
  const t = useT();
  const [drag, setDrag] = useState<readonly [Point, Point] | null>(null);
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!shape || e.button !== 0) return;
    e.preventDefault();
    const at = pointOf(e);
    if (shape === "polygon") {
      const [first] = points;
      if (first && points.length >= 3 && far(at, first) < 0.03) onZone({ shape, points });
      else onPoints([...points, at]);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag([at, at]);
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag || !shape) return;
    setDrag(null);
    const end = pointOf(e);
    if (far(drag[0], end) >= 0.01) onZone({ shape, points: [drag[0], end] });
  };
  const started: Zone | null = drag && shape ? { shape, points: drag } : points.length ? polygon(points) : null;
  return (
    <div className={["lf-wrap", frozen && "frz", hidden && "geo-off"].filter(Boolean).join(" ")}>
      <div className="vid live-frame">
        <LiveVideo key={camera.uid} camera={camera} frozen={frozen} />
        <svg
          className={shape ? "zone-svg on" : "zone-svg"}
          style={{ touchAction: "none" }}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="application"
          aria-label={t("det.frame")}
          onPointerDown={down}
          onPointerMove={(e) => drag && setDrag([drag[0], pointOf(e)])}
          onPointerUp={up}
          onPointerCancel={() => setDrag(null)}
        >
          <g>{!shape && zone && <Figure {...zone} />}</g>
          <g>{started && <Figure {...started} />}</g>
        </svg>
      </div>
      {frozen && (
        <span className="lf-frz-tag">
          <Icon name="pause" size={12} />
          {t("det.frame.freeze")}
        </span>
      )}
    </div>
  );
}
const polygon = (points: readonly Point[]): Zone => ({ shape: points.length > 2 ? "polygon" : "line", points });

const STROKE = { stroke: "var(--bl)", strokeWidth: 2, vectorEffect: "non-scaling-stroke" } as const;
const FILL = { ...STROKE, fill: "var(--bl)", fillOpacity: 0.16 };
function Figure({ shape, points }: Zone) {
  const at = points.map(([x, y]): Point => [x * 100, y * 100]);
  const [a, b] = at;
  return (
    <>
      {a && b && shape === "line" && <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...STROKE} />}
      {a && b && shape === "rect" && (
        <rect
          x={Math.min(a[0], b[0])}
          y={Math.min(a[1], b[1])}
          width={Math.abs(a[0] - b[0])}
          height={Math.abs(a[1] - b[1])}
          {...FILL}
        />
      )}
      {shape === "polygon" && <polygon points={at.map((p) => p.join()).join(" ")} {...FILL} />}
      {at.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.4" fill="var(--bl)" vectorEffect="non-scaling-stroke" />
      ))}
    </>
  );
}
