import type { RuleTrigger } from "../../core/api/gen/contract.schemas";
import type { FieldSchema } from "../schema";
import type { Values } from "./family";

/** Событие камеры, которое создаёт детектор. */
export interface DetectorEvent {
  event: string;
  match: Record<string, string>;
}
// У этих видов своё событие; остальные приходят как other с уточнением
const OWN: ReadonlySet<unknown> = new Set(["motion", "linecross", "abandoned", "disappeared", "crowd", "lpr"]);

type Events = Readonly<Record<string, readonly string[]>>;
/** События видов аналитики из схемы детектора (x-events). */
export function asEvents(schema: FieldSchema): Events {
  const field: (FieldSchema & { "x-events"?: Events }) | undefined = schema.properties?.["analyticsKind"];
  return field?.["x-events"] ?? {};
}

/** События детектора; пусто — событий он не создаёт. */
export function eventsOf({ detectorKind, analyticsKind, template }: Values, byKind: Events): DetectorEvent[] {
  // Маскирование по людям событий не создаёт
  if (typeof detectorKind !== "string" || detectorKind === "privacy") return [];
  if (OWN.has(detectorKind)) return [{ event: detectorKind, match: {} }];
  if (typeof analyticsKind === "string") return (byKind[analyticsKind] ?? []).map((event) => ({ event, match: {} }));
  if (typeof template === "string") return [{ event: "other", match: { template } }];
  return detectorKind === "other" ? [] : [{ event: "other", match: { detectorKind } }];
}

/** Правило ждёт это событие этой камеры. */
export function firesOn({ event, match, target }: RuleTrigger, own: DetectorEvent, camera: string): boolean {
  const wanted = match as Record<string, unknown>;
  return (
    event === own.event &&
    Object.entries(own.match).every(([key, v]) => wanted[key] === undefined || wanted[key] === v) &&
    target?.include.some((x) => "uid" in x && x.uid === camera) === true
  );
}

/** Событие камеры, которое бывает от детектора. */
export const isDetectorEvent = (event: string, byKind: Events) =>
  OWN.has(event) || event === "other" || Object.values(byKind).some((list) => list.includes(event));
