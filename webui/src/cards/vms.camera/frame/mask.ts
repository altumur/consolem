import { arrowStep, distance, shift, type Point } from "./geometry";

export const MASK_COLOR = "#fbbf24";
type Area = readonly Point[];
export type Tool = "poly" | "rect";
export interface Limits {
  areas: number;
  points: number;
}
/** Редактор маски: области и то, что делает мышь. */
export interface Mask {
  areas: readonly Area[];
  tool: Tool | null;
  /** Выбранная область и её точка */
  area: number | null;
  point: number | null;
  /** Начатая область: точки многоугольника или угол прямоугольника */
  started: Area;
  /** Курсор, пока область не закончена */
  cursor: Point | null;
  drag: { what: "point"; moved: boolean } | { what: "area"; from: Point; was: Area } | { what: "rect" } | null;
  /** Почему не вышло */
  refusal: "fewPoints" | "manyPoints" | "manyAreas" | null;
}
const CLOSE = 3;
const MIN_SIDE = 0.02;

export const openMask = (areas: readonly Area[]): Mask => ({
  areas,
  tool: null,
  area: null,
  point: null,
  started: [],
  cursor: null,
  drag: null,
  refusal: null,
});
const idle = (m: Mask): Mask => ({ ...m, tool: null, started: [], cursor: null, drag: null });
const replace = (m: Mask, index: number, area: Area): Mask => ({
  ...m,
  areas: m.areas.map((a, i) => (i === index ? area : a)),
});

/** Взять инструмент; тот же — положить. */
export const pickTool = (m: Mask, tool: Tool): Mask => ({
  ...idle(m),
  tool: m.tool === tool ? null : tool,
  area: null,
  point: null,
});
export const pickArea = (m: Mask, index: number): Mask => ({
  ...idle(m),
  area: m.area === index ? null : index,
  point: null,
});
export const removeArea = (m: Mask, index: number): Mask => ({
  ...idle(m),
  areas: m.areas.filter((_, i) => i !== index),
  area: null,
  point: null,
});
export const clearAreas = (m: Mask): Mask => ({ ...idle(m), areas: [], area: null, point: null });

function addArea(m: Mask, area: Area, limits: Limits): Mask {
  if (m.areas.length >= limits.areas) return { ...idle(m), refusal: "manyAreas" };
  return { ...idle(m), areas: [...m.areas, area], area: m.areas.length, point: null };
}
export function closeArea(m: Mask, limits: Limits): Mask {
  if (m.tool !== "poly" || !m.started.length) return m;
  return m.started.length < 3 ? { ...m, refusal: "fewPoints" } : addArea(m, m.started, limits);
}
function closeRect(m: Mask, [x, y]: Point, limits: Limits): Mask {
  const [from] = m.started;
  if (!from) return m;
  const [x0, x1] = [Math.min(from[0], x), Math.max(from[0], x)];
  const [y0, y1] = [Math.min(from[1], y), Math.max(from[1], y)];
  if (x1 - x0 < MIN_SIDE || y1 - y0 < MIN_SIDE) return { ...m, started: [], cursor: null, drag: null };
  return addArea(
    m,
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    limits,
  );
}
function addPoint(m: Mask, at: Point, limits: Limits): Mask {
  const [first] = m.started;
  const last = m.started.at(-1);
  if (first && m.started.length >= 3 && distance(at, first) <= CLOSE) return closeArea(m, limits);
  // Второй щелчок двойного
  if (last && distance(at, last) <= 1) return m;
  if (m.started.length >= limits.points) return { ...m, refusal: "manyPoints" };
  return { ...m, started: [...m.started, at] };
}

/** Фигуры под мышью: «область», «область:точка», «область+сторона». */
function parseHit(hit: string | null) {
  const m = /^(\d+)(?:([:+])(\d+))?$/.exec(hit ?? "");
  return m ? { area: Number(m[1]), sign: m[2], at: Number(m[3]) } : null;
}

export function down(m: Mask, at: Point, hit: string | null, limits: Limits): Mask {
  if (m.tool === "poly") return addPoint(m, at, limits);
  if (m.tool === "rect")
    return m.started.length ? closeRect(m, at, limits) : { ...m, started: [at], drag: { what: "rect" } };
  const on = parseHit(hit);
  const area = on && m.areas[on.area];
  if (!area) {
    const chosen = m.area === null ? undefined : m.areas[m.area];
    if (m.area === null || m.point === null || !chosen) return { ...m, area: null, point: null };
    // Точка без перетаскивания: щёлкнули её, потом новое место
    return {
      ...replace(
        m,
        m.area,
        chosen.map((p, i) => (i === m.point ? at : p)),
      ),
      point: null,
    };
  }
  if (on.sign === "+")
    return {
      ...replace(m, on.area, area.toSpliced(on.at + 1, 0, at)),
      area: on.area,
      point: on.at + 1,
      drag: { what: "point", moved: true },
    };
  if (on.sign === ":") return { ...m, area: on.area, point: on.at, drag: { what: "point", moved: false } };
  return { ...m, area: on.area, point: null, drag: { what: "area", from: at, was: area } };
}

export function move(m: Mask, at: Point): Mask {
  if (m.started.length) return { ...m, cursor: at };
  const { drag } = m;
  const area = m.area === null ? undefined : m.areas[m.area];
  if (!drag || !area || m.area === null) return m;
  if (drag.what === "area") return replace(m, m.area, shift(drag.was, at[0] - drag.from[0], at[1] - drag.from[1]));
  if (drag.what !== "point") return m;
  const moved = area.map((p, i) => (i === m.point ? at : p));
  return { ...replace(m, m.area, moved), drag: { what: "point", moved: true } };
}

export function up(m: Mask, limits: Limits): Mask {
  const { drag, cursor } = m;
  const [from] = m.started;
  // Щелчок без протяжки ставит первый угол, второй щелчок — противоположный
  if (drag?.what === "rect")
    return from && cursor && distance(from, cursor) > 2 ? closeRect(m, cursor, limits) : { ...m, drag: null };
  return drag?.what === "point" && drag.moved ? { ...m, drag: null, point: null } : { ...m, drag: null };
}

function removePoint(m: Mask, index: number, point: number): Mask {
  const area = m.areas[index];
  if (!area) return m;
  if (area.length <= 3) return { ...m, refusal: "fewPoints" };
  return { ...replace(m, index, area.toSpliced(point, 1)), point: null };
}
/** Правый щелчок: убрать последнюю точку начатой области или точку под мышью. */
export function context(m: Mask, hit: string | null): Mask {
  if (m.tool === "poly" && m.started.length) return { ...m, started: m.started.slice(0, -1) };
  const on = parseHit(hit);
  return on?.sign === ":" ? removePoint(m, on.area, on.at) : m;
}

/** Клавиша на кадре; null — не наша. */
export function key(m: Mask, name: string, shiftKey: boolean, limits: Limits): Mask | null {
  const erase = name === "Delete" || name === "Backspace";
  if (name === "Escape") {
    if (m.point !== null) return { ...m, point: null };
    return m.tool ? idle(m) : null;
  }
  if (m.started.length && m.tool === "poly") {
    if (name === "Enter") return closeArea(m, limits);
    if (name === "Backspace") return { ...m, started: m.started.slice(0, -1) };
  }
  const step = arrowStep(name, shiftKey);
  const area = m.area === null ? undefined : m.areas[m.area];
  // Стрелки на кадре никогда не уходят дереву: там они переключили бы камеру
  if (m.area === null || !area) return step ? m : null;
  if (erase) return m.point === null ? removeArea(m, m.area) : removePoint(m, m.area, m.point);
  return step && replace(m, m.area, shift(area, ...step));
}
