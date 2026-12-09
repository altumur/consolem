import type { Point } from "./calibration";

export const MODES = ["off", "manual", "auto", "userPriority", "ptzPriority"] as const;
export type Mode = (typeof MODES)[number];
export interface Overview {
  uid: string;
  points: Point[];
  checkedAt?: string | null;
}
/** Слежение, как его хранит сервер (tagTrack). */
export interface Tracking {
  mode?: Mode;
  objectTimeSec?: number;
  overviews?: Overview[];
}
/** Слежение с умолчаниями. */
export const trackingOf = (value: unknown): Required<Tracking> => ({
  mode: "off",
  objectTimeSec: 10,
  overviews: [],
  ...(value as Tracking | null | undefined),
});
