import type { ExportArea } from "../../../core/api/gen/contract.schemas";
import type { OrderStart } from "../../../form/export/order";
import { HOUR } from "./ticks";

const AROUND = 30_000;
const FRAME = 1000;
/** Меньше — не область, а щелчок */
const MIN_AREA = 0.02;

export type Area = ExportArea;
interface Now {
  uid: string;
  /** Момент записи на экране; null — идёт живое */
  head: number | null;
  /** Видимая часть шкалы */
  shown: { from: number; to: number };
}

/** Запись: вокруг момента на экране, иначе видимый час; иначе отрезок предложит сам заказ. */
export function videoOrder({ uid, head, shown }: Now): OrderStart {
  const cameras = [{ uid }];
  if (head !== null) return { cameras, periods: [{ from: head - AROUND, to: head + AROUND }] };
  return shown.to - shown.from <= HOUR ? { cameras, periods: [shown] } : { cameras };
}

/** Кадр или его область. */
export function frameOrder({ uid, head }: Now, area: Area | null, liveFrame: boolean): OrderStart {
  const cameras = [{ uid, ...(area && { area }) }];
  if (head !== null) return { cameras, format: "jpg", periods: [{ from: head, to: head + FRAME }] };
  return { cameras, format: "jpg", live: liveFrame };
}

type Point = readonly [x: number, y: number];
const round = (v: number) => Math.round(v * 1000) / 1000;
/** Область между двумя углами, в долях кадра. */
export function areaOf(a: Point, b: Point): Area {
  return {
    x: round(Math.min(a[0], b[0])),
    y: round(Math.min(a[1], b[1])),
    w: round(Math.abs(a[0] - b[0])),
    h: round(Math.abs(a[1] - b[1])),
  };
}
export const isArea = ({ w, h }: Area) => w > MIN_AREA && h > MIN_AREA;
