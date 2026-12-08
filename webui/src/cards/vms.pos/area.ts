/** Зона титров в долях кадра. */
export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Overlay {
  cameraId: string;
  area: Area;
}
export const asOverlays = (v: unknown): Overlay[] => (Array.isArray(v) ? (v as Overlay[]) : []);

export const START_AREA: Area = { x: 0.02, y: 0.04, w: 0.52, h: 0.74 };
export const PRESETS = [
  { id: "tl", area: START_AREA },
  { id: "tr", area: { x: 0.46, y: 0.04, w: 0.52, h: 0.74 } },
  { id: "bl", area: { x: 0.02, y: 0.22, w: 0.52, h: 0.74 } },
  { id: "br", area: { x: 0.46, y: 0.22, w: 0.52, h: 0.74 } },
  { id: "bottom", area: { x: 0.03, y: 0.72, w: 0.94, h: 0.25 } },
] as const;

export const CORNERS = ["nw", "ne", "sw", "se"] as const;
export type Grip = (typeof CORNERS)[number] | "move";

const MIN = 0.08;
const clamp = (v: number, min: number, max: number) => Number(Math.min(max, Math.max(min, v)).toFixed(4));

/** Зону сдвинули или потянули за угол на dx, dy. */
export function dragArea({ x, y, w, h }: Area, grip: Grip, dx: number, dy: number): Area {
  if (grip === "move") return { x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h), w, h };
  const left = grip.includes("w") ? clamp(x + dx, 0, x + w - MIN) : x;
  const top = grip.includes("n") ? clamp(y + dy, 0, y + h - MIN) : y;
  const right = grip.includes("e") ? clamp(x + w + dx, x + MIN, 1) : x + w;
  const bottom = grip.includes("s") ? clamp(y + h + dy, y + MIN, 1) : y + h;
  return { x: left, y: top, w: clamp(right - left, MIN, 1), h: clamp(bottom - top, MIN, 1) };
}

/** Число в процентах в поле зоны. Зона не выходит за кадр. */
export function setSide(area: Area, side: keyof Area, percent: number): Area {
  const v = clamp(percent / 100, 0, 1);
  const { x, y, w, h } = area;
  switch (side) {
    case "x":
      return { ...area, x: clamp(v, 0, 1 - w) };
    case "y":
      return { ...area, y: clamp(v, 0, 1 - h) };
    case "w":
      return { ...area, w: clamp(v, MIN, Math.max(MIN, 1 - x)) };
    case "h":
      return { ...area, h: clamp(v, MIN, Math.max(MIN, 1 - y)) };
  }
}

// Ширина знака моноширинного шрифта против высоты строки и ширины кадра 16:9
const CHAR = 0.27;

/** Строки не помещаются в зону. Высота строки — доля высоты кадра. */
export function overflows(lines: readonly string[], height: number, { w, h }: Area): boolean {
  const longest = Math.max(0, ...lines.map((l) => l.length));
  return lines.length * height > h || longest * height * CHAR > w;
}
