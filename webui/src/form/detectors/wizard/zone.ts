import { isRecord } from "../../../core/draft/draft";
import type { useT } from "../../../core/i18n/I18n";
import type { Point } from "../../frame/geometry";
import { pointsOf } from "../zones";

const SHAPES = ["rect", "polygon", "line"] as const;
export type ZoneShape = (typeof SHAPES)[number];
export interface Zone {
  shape: ZoneShape;
  points: readonly Point[];
}
export function zoneOf(value: unknown): Zone | null {
  if (!isRecord(value)) return null;
  const shape = SHAPES.find((s) => s === value["shape"]);
  const points = pointsOf(value["points"]);
  return shape && points.length ? { shape, points } : null;
}
/** «вся картинка», «Прямоугольник», «Полигон, 5 точек». */
export function zoneText(zone: Zone | null, t: ReturnType<typeof useT>): string {
  if (!zone) return t("det.wz.whole");
  return zone.shape === "polygon" ? t("det.wz.polygonOf", { n: zone.points.length }) : t(`det.wz.${zone.shape}`);
}
