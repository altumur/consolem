import { useId } from "react";
import { useT } from "../../../core/i18n/I18n";
import { HEIGHT, WIDTH, type Point } from "../../../form/frame/geometry";
import type { Areas } from "../../../form/frame/areas";

export const MASK_COLOR = "#fbbf24";
const svg = ([x, y]: Point) => `${(x * WIDTH).toFixed(1)},${(y * HEIGHT).toFixed(1)}`;
const MOSAIC = [
  ["#6b7686", 0, 0],
  ["#8a94a3", 3, 0],
  ["#4f5866", 0, 3],
  ["#77808e", 3, 3],
] as const;

/** Области маски на кадре. */
interface Props {
  mask: Areas;
  view: boolean;
  /** Чёрная заливка вместо мозаики */
  black: boolean;
  maxPoints: number;
}
export function MaskShapes({ mask, view, black, maxPoints }: Props) {
  const t = useT();
  const mosaic = useId();
  const fill = black ? "#000" : `url(#${mosaic})`;
  const { areas, area: chosen, point, tool, started, cursor } = mask;
  const path = cursor ? [...started, cursor] : started;
  const [from] = started;
  return (
    <>
      <defs>
        <pattern id={mosaic} width="6" height="6" patternUnits="userSpaceOnUse">
          {MOSAIC.map(([color, x, y]) => (
            <rect key={color} x={x} y={y} width="3" height="3" fill={color} />
          ))}
        </pattern>
      </defs>
      {areas.map((area, i) => {
        const top = area.reduce<Point>((m, p) => (p[1] < m[1] ? p : m), area[0] ?? [0, 0]);
        const on = chosen === i && !tool && !view;
        return (
          <g key={i}>
            <polygon
              className={["pm-a", chosen === i && "sel", view && "view"].filter(Boolean).join(" ")}
              data-hit={i}
              points={area.map(svg).join(" ")}
              fill={fill}
            />
            {!view && (
              <text className="dw-tx" x={top[0] * WIDTH + 1.5} y={top[1] * HEIGHT + 4}>
                {t("cam.mask.area", { n: i + 1 })}
              </text>
            )}
            {on && area.length < maxPoints && <SidePoints area={area} index={i} />}
            {on &&
              area.map((p, j) => (
                <circle
                  key={j}
                  className={point === j ? "dw-hd on" : "dw-hd"}
                  data-hit={`${i}:${j}`}
                  cx={p[0] * WIDTH}
                  cy={p[1] * HEIGHT}
                  r="1.7"
                  style={{ ["--c" as string]: MASK_COLOR }}
                >
                  <title>{t("cam.mask.pointHint", { n: j + 1 })}</title>
                </circle>
              ))}
          </g>
        );
      })}
      {tool === "poly" && from && (
        <g style={{ ["--c" as string]: MASK_COLOR }} pointerEvents="none">
          <polyline className="dw-pl" points={path.map(svg).join(" ")} />
          {started.map((p, i) => {
            const closes = i === 0 && started.length >= 3;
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
      )}
      {tool === "rect" && from && cursor && (
        <polygon
          className="pm-a pm-draft"
          points={[from, [cursor[0], from[1]] as const, cursor, [from[0], cursor[1]] as const].map(svg).join(" ")}
          fill={fill}
        />
      )}
    </>
  );
}

/** «+» на сторонах выбранной области. */
function SidePoints({ area, index }: { area: readonly Point[]; index: number }) {
  const t = useT();
  return area.map((p, i) => {
    const next = area[(i + 1) % area.length] ?? p;
    const x = ((p[0] + next[0]) / 2) * WIDTH;
    const y = ((p[1] + next[1]) / 2) * HEIGHT;
    return (
      <g key={i} className="dw-mid" style={{ ["--c" as string]: MASK_COLOR }}>
        <title>{t("cam.mask.addPoint")}</title>
        <circle data-hit={`${index}+${i}`} cx={x} cy={y} r="1.3" />
        <path d={`M${x - 0.75} ${y}h1.5M${x} ${y - 0.75}v1.5`} pointerEvents="none" />
      </g>
    );
  });
}
