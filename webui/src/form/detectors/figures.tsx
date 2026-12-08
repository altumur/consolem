import type { CSSProperties } from "react";
import type { Areas } from "../frame/areas";
import { HEIGHT, WIDTH, type Point } from "../frame/geometry";
import { isFixed, POINTS_MAX, type Shape } from "./useFrame";

type Points = readonly Point[];
const svg = ([x, y]: Point) => `${(x * WIDTH).toFixed(1)},${(y * HEIGHT).toFixed(1)}`;
const tint = (color: string) => ({ "--c": color }) as CSSProperties;
const LOOK = { in: "dw-a", ex: "dw-a ex", s2: "dw-a s2", cal: "dw-cal", sub: "dw-sa", mask: "dw-sa mask", line: "" };

interface FigureProps {
  shape: Shape;
  /** Узор исключения */
  hatch: string;
  index?: number;
  pale?: boolean;
  /** Бледная, но на её чип навели */
  lit?: boolean;
  selected?: boolean;
  point?: number | null;
  handles?: boolean;
}
export function Figure(props: FigureProps) {
  const { shape, hatch, index, pale = false, lit = false, selected = false, point = null, handles = false } = props;
  const { points, color, look, name } = shape;
  if (look === "line") return <Line {...props} />;
  const first = points[0] ?? [0, 0];
  const top = points.reduce<Point>((m, p) => (p[1] < m[1] || (p[1] === m[1] && p[0] < m[0]) ? p : m), first);
  const isSub = look === "sub" || look === "mask";
  const label = isSub
    ? { x: first[0] * WIDTH + 1, y: first[1] * HEIGHT - 1.2 }
    : { x: top[0] * WIDTH + 1.5, y: top[1] * HEIGHT + 4 };
  return (
    <g style={tint(color)}>
      <polygon
        className={[LOOK[look], selected && "sel", pale && "dim", lit && "hov"].filter(Boolean).join(" ")}
        style={look === "ex" ? { fill: `url(#${hatch})` } : undefined}
        data-hit={index}
        points={points.map(svg).join(" ")}
      />
      {!pale && (
        <text className="dw-tx" {...label} style={isSub || look === "cal" ? { fill: color } : undefined}>
          {name}
        </text>
      )}
      {handles && selected && !isFixed(shape) && points.length < POINTS_MAX && <Sides points={points} index={index} />}
      {handles && <Handles points={points} index={index} point={point} r={isSub ? 1.5 : 1.7} />}
    </g>
  );
}

interface HandlesProps {
  points: Points;
  index: number | undefined;
  point: number | null;
  r?: number;
}
function Handles({ points, index, point, r = 1.7 }: HandlesProps) {
  return points.map((p, i) => (
    <circle
      key={i}
      className={point === i ? "dw-hd on" : "dw-hd"}
      data-hit={`${index}:${i}`}
      cx={p[0] * WIDTH}
      cy={p[1] * HEIGHT}
      r={point === i ? r + 0.6 : r}
    />
  ));
}
/** «+» на сторонах. */
function Sides({ points, index }: { points: Points; index: number | undefined }) {
  return points.map((p, i) => {
    const next = points[(i + 1) % points.length] ?? p;
    const x = ((p[0] + next[0]) / 2) * WIDTH;
    const y = ((p[1] + next[1]) / 2) * HEIGHT;
    return (
      <g key={i} className="dw-mid">
        <circle data-hit={`${index}+${i}`} cx={x} cy={y} r="1.3" />
        <path d={`M${x - 0.75} ${y}h1.5M${x} ${y - 0.75}v1.5`} />
      </g>
    );
  });
}

/** Линия: с какой стороны A, с какой B и куда ждут объект. */
function Line({ shape, index, pale = false, lit = false, point = null, handles = false }: FigureProps) {
  const { points, color, name, direction = "both" } = shape;
  const [from, to] = points;
  if (!from || !to) return null;
  const [x1, y1, x2, y2] = [from[0] * WIDTH, from[1] * HEIGHT, to[0] * WIDTH, to[1] * HEIGHT];
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [nx, ny] = [(y1 - y2) / length, (x2 - x1) / length];
  // Точка на стрелке поперёк линии, far единиц от середины
  const across = (far: number) => ({ x: (x1 + x2) / 2 + nx * far, y: (y1 + y2) / 2 + ny * far });
  const head = (side: 1 | -1) => {
    const tip = across(7 * side);
    const base = across(4 * side);
    return `M${base.x - ny * 2} ${base.y + nx * 2}L${tip.x} ${tip.y}L${base.x + ny * 2} ${base.y - nx * 2}`;
  };
  const heads = [direction !== "ba" && head(1), direction !== "ab" && head(-1)].filter(Boolean).join("");
  const [start, end, a, b] = [across(-7), across(7), across(-10), across(10)];
  return (
    <g style={tint(color)} className={pale ? (lit ? "dim hov" : "dim") : undefined}>
      <line className="dw-l" data-hit={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} />
      <g pointerEvents="none" fill="none" stroke={color} strokeWidth=".9">
        <path d={`M${start.x} ${start.y}L${end.x} ${end.y}`} strokeDasharray="1.5 1" />
        <path d={heads} />
      </g>
      {!pale && (
        <>
          <text className="dw-tx" x={a.x} y={a.y + 1} textAnchor="middle">
            {"A"}
          </text>
          <text className="dw-tx" x={b.x} y={b.y + 1} textAnchor="middle">
            {"B"}
          </text>
          <text className="dw-tx" x={x2 + 1.5} y={y2 - 1}>
            {name}
          </text>
        </>
      )}
      {handles && <Handles points={points} index={index} point={point} />}
    </g>
  );
}

/** Начатая фигура. */
export function Started({ areas: { tool, started, cursor, drag }, color }: { areas: Areas; color: string }) {
  const [from] = started;
  if (!from) return null;
  const rect = drag?.what === "rect" && tool !== "line" && cursor;
  const path = cursor ? [...started, cursor] : started;
  const shown: Points = rect ? [from, [cursor[0], from[1]], cursor, [from[0], cursor[1]], from] : path;
  return (
    <g style={tint(color)} pointerEvents="none">
      <polyline className="dw-pl" points={shown.map(svg).join(" ")} />
      {!rect &&
        started.map((p, i) => {
          const closes = i === 0 && started.length >= 3 && tool === "area";
          return (
            <circle
              key={i}
              className={closes ? "dw-pd first" : "dw-pd"}
              cx={p[0] * WIDTH}
              cy={p[1] * HEIGHT}
              r={closes ? 2.2 : 1.3}
            />
          );
        })}
    </g>
  );
}

interface SizeBoxProps {
  part: "min" | "max";
  size: readonly [number, number];
  /** Середина низа */
  at: Point;
  label: string;
}
export function SizeBox({ part, size, at, label }: SizeBoxProps) {
  const [w, h] = [size[0] * WIDTH, size[1] * HEIGHT];
  const [x, y] = [at[0] * WIDTH - w / 2, at[1] * HEIGHT - h];
  return (
    <>
      <rect className="dw-sz" data-hit={`size-${part}`} x={x} y={y} width={w} height={h} />
      <text className="dw-tx" x={x + 1} y={y - 1.2}>
        {label}
      </text>
      <circle className="dw-hd" data-hit={`size-${part}:`} cx={x + w} cy={y} r="1.7" style={tint("#fde047")} />
    </>
  );
}
