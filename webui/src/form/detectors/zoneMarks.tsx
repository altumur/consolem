import { useT } from "../../core/i18n/I18n";
import { HEIGHT, WIDTH, type Point } from "../frame/geometry";
import type { ZoneMeta } from "./zones";

/** Точка рисунка 160 × 90. */
export type XY = readonly [x: number, y: number];
type Points = readonly Point[];

const middle = (p: XY, q: XY): XY => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const size = (p: XY, q: XY) => Math.hypot(q[0] - p[0], q[1] - p[1]);
const text = ([x, y]: XY) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** Наконечник стрелки from → to. */
export function arrow(from: XY, to: XY): string {
  const length = size(from, to) || 1;
  const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const [x, y] = [to[0] - ux * 3, to[1] - uy * 3];
  return `M${text([x - uy * 2, y + ux * 2])}L${text(to)}L${text([x + uy * 2, y - ux * 2])}`;
}

/** Передняя сторона и стрелки пересечения границы. */
export function ZoneMarks({ points, meta, color }: { points: Points; meta: ZoneMeta; color: string }) {
  const xy = points.map(([x, y]): XY => [x * WIDTH, y * HEIGHT]);
  const { frontEdge, crossing } = meta;
  return (
    <>
      {frontEdge !== null && frontEdge < xy.length && <Front xy={xy} front={frontEdge} color={color} />}
      {crossing && <Crossing xy={xy} way={crossing} color={color} />}
    </>
  );
}

const cornerOf = (xy: readonly XY[], i: number): XY => xy[(i + xy.length) % xy.length] ?? [0, 0];

/** Уголок от середины стороны к серединам соседних и подпись внутри зоны. */
function Front({ xy, front, color }: { xy: readonly XY[]; front: number; color: string }) {
  const t = useT();
  const side = (i: number) => middle(cornerOf(xy, i), cornerOf(xy, i + 1));
  const [from, to, at] = [cornerOf(xy, front), cornerOf(xy, front + 1), side(front)];
  const center = xy.reduce<XY>(([x, y], p) => [x + p[0] / xy.length, y + p[1] / xy.length], [0, 0]);
  const length = size(at, center) || 1;
  return (
    <>
      <g pointerEvents="none" fill="none" stroke={color}>
        <path d={`M${text(from)}L${text(to)}`} strokeWidth="1.6" />
        <path
          d={`M${text(side(front - 1))}L${text(at)}L${text(side(front + 1))}`}
          strokeWidth=".8"
          strokeDasharray="2 1"
        />
      </g>
      <text
        className="dw-tx"
        x={at[0] + ((center[0] - at[0]) / length) * 5}
        y={at[1] + ((center[1] - at[1]) / length) * 5 + 1}
        textAnchor="middle"
        style={{ fill: color }}
      >
        {t("det.zone.frontMark")}
      </text>
    </>
  );
}

/** Стрелки поперёк сторон: внутрь, наружу или в обе стороны. */
function Crossing({ xy, way, color }: { xy: readonly XY[]; way: string; color: string }) {
  const sides = xy.map((p, i) => ({ p, q: cornerOf(xy, i + 1), length: size(p, cornerOf(xy, i + 1)) }));
  const longest = Math.max(...sides.map((s) => s.length));
  return (
    <g pointerEvents="none" fill="none" stroke={color} strokeWidth=".9">
      {sides.map(({ p, q, length }, i) => {
        // Короткая сторона — без стрелок, но хотя бы одна сторона их показывает
        if (length < 8 && length !== longest) return null;
        const m = middle(p, q);
        const normal: XY = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
        const sign = isInside(xy, [m[0] + normal[0] / 2, m[1] + normal[1] / 2]) ? 1 : -1;
        const far = Math.min(7, length * 0.4) * sign;
        const inner: XY = [m[0] + normal[0] * far, m[1] + normal[1] * far];
        const outer: XY = [m[0] - normal[0] * far, m[1] - normal[1] * far];
        return (
          <g key={i}>
            <path d={`M${text(outer)}L${text(inner)}`} strokeDasharray="1.5 1" />
            {way !== "out" && <path d={arrow(outer, inner)} />}
            {way !== "in" && <path d={arrow(inner, outer)} />}
          </g>
        );
      })}
    </g>
  );
}
function isInside(xy: readonly XY[], [x, y]: XY): boolean {
  return xy.reduce((inside, [ax, ay], i) => {
    const [bx, by] = cornerOf(xy, i + 1);
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside;
  }, false);
}

/** Номера точек выбранной зоны: по ним находят «Сторону 2–3». */
export function PointNumbers({ points }: { points: Points }) {
  return points.map((p, i) => (
    <text key={i} className="dw-tx" x={p[0] * WIDTH + 2} y={p[1] * HEIGHT - 1.6} style={{ fill: "var(--dw-ln)" }}>
      {i + 1}
    </text>
  ));
}
