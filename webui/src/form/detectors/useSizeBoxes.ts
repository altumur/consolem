import { useState } from "react";
import type { Point } from "../frame/geometry";
import { withSize, type Size } from "./rows";

type Part = "min" | "max";
interface Drag {
  part: Part;
  /** Тянут угол; иначе рамку целиком: сдвиг от её низа */
  grip: Point | null;
}
const clamp = (v: number, min = 0) => Number(Math.min(1, Math.max(min, v)).toFixed(4));

/** Рамки размера объекта на кадре: угол меняет размер, сама рамка только переезжает. */
export function useSizeBoxes(size: Size | null, onChange: (size: Size) => void) {
  // Середина низа рамки
  const [at, setAt] = useState<Record<Part, Point>>({ min: [0.1, 0.97], max: [0.5, 0.97] });
  const [drag, setDrag] = useState<Drag | null>(null);
  return {
    at,
    /** true — взяли рамку */
    down: ([x, y]: Point, hit: string | null): boolean => {
      const [, part, corner] = /^size-(min|max)(:)?$/.exec(hit ?? "") ?? [];
      if (!size || (part !== "min" && part !== "max")) return false;
      setDrag({ part, grip: corner ? null : [x - at[part][0], y - at[part][1]] });
      return true;
    },
    move: ([x, y]: Point): boolean => {
      if (!drag || !size) return false;
      const { part, grip } = drag;
      const [cx, bottom] = at[part];
      if (grip) setAt({ ...at, [part]: [clamp(x - grip[0]), clamp(y - grip[1])] });
      else onChange(withSize(size, part, [clamp(Math.abs(x - cx) * 2, 0.01), clamp(bottom - y, 0.01)]));
      return true;
    },
    up: (): boolean => {
      setDrag(null);
      return drag !== null;
    },
  };
}
