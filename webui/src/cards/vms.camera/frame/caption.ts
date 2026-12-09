import type { FieldSchema } from "../../../form/schema";
import { clamp, HEIGHT, WIDTH, type Point } from "../../../form/frame/geometry";

/** Надпись, как её хранит сервер (overlayTexts): чего нет — по умолчанию из схемы. */
export type Caption = Readonly<Record<string, unknown>>;
const isCaption = (v: unknown): v is Caption => typeof v === "object" && v !== null;
export const captionsOf = (value: unknown): Caption[] => (Array.isArray(value) ? value.filter(isCaption) : []);
/** Надпись, какой её видно. */
export interface Look {
  text: string;
  pos: Point;
  font: string;
  style: string;
  underline: boolean;
  strikeout: boolean;
  /** Доля высоты кадра */
  height: number;
  color: string;
  outline: boolean;
  outlineColor: string;
  outlineW: number;
  bg: boolean;
  bgColor: string;
  bgClear: number;
}
// size — пункты для кадра высотой 1080: его читают клиенты, которые не знают height
const POINTS = 1080 / 1.73;
export const sizeOf = (height: number) => Math.round(height * POINTS);

export function look(caption: Caption, fields: Record<string, FieldSchema> = {}): Look {
  const get = (name: string) => caption[name] ?? fields[name]?.default;
  const text = (name: string, or = "") => {
    const v = get(name);
    return typeof v === "string" ? v : or;
  };
  const number = (name: string, or: number) => {
    const v = get(name);
    return typeof v === "number" ? v : or;
  };
  const pos = caption["pos"];
  const [x, y] = Array.isArray(pos) ? (pos as unknown[]) : [];
  const size = caption["size"];
  return {
    text: text("text"),
    pos: [clamp(Number(x) || 0), clamp(Number(y) || 0)],
    font: text("fontName") || text("font"),
    style: text("style", "normal"),
    underline: get("underline") === true,
    strikeout: get("strikeout") === true,
    height:
      typeof size === "number" && caption["height"] === undefined
        ? Math.round((size / POINTS) * 1000) / 1000
        : number("height", 0.1),
    color: text("color", "#ffffff"),
    outline: get("outline") === true,
    outlineColor: text("outlineColor", "#000000"),
    outlineW: number("outlineW", 2),
    bg: get("bg") === true,
    bgColor: text("bgColor", "#000000"),
    bgClear: number("bgClear", 40),
  };
}

/** Окно надписи в единицах кадра: ширина — оценка по средней ширине буквы. */
const LETTER: Readonly<Record<string, number>> = {
  Arial: 0.55,
  "Segoe UI": 0.54,
  Verdana: 0.63,
  "Courier New": 0.6,
  Consolas: 0.55,
};
export function box({ text, pos, font, style, height }: Look) {
  const size = (height * HEIGHT) / 1.3;
  const pad = size * 0.25;
  const bold = style.startsWith("bold") ? 1.07 : 1;
  const w = Math.max(1, text.length) * size * (LETTER[font] ?? 0.56) * bold + pad * 2;
  return { x: pos[0] * WIDTH, y: pos[1] * HEIGHT, w, h: size * 1.3, size, pad };
}
export function fits(of: Look): boolean {
  const b = box(of);
  return b.x + b.w <= WIDTH + 0.01 && b.y + b.h <= HEIGHT + 0.01;
}
/** Место надписи, чтобы она не вышла за край. */
export function inFrame(of: Look, [x, y]: Point): Point {
  const b = box(of);
  return [clamp(x, 0, Math.max(0, 1 - b.w / WIDTH)), clamp(y, 0, Math.max(0, 1 - b.h / HEIGHT))];
}
