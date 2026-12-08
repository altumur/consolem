import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { editUnit, useDrafts } from "../../../core/draft/drafts";

export type Get = (name: string) => unknown;

const pixels = (res: unknown) => {
  const m = /^(\d+)x(\d+)$/.exec(typeof res === "string" ? res : "");
  return m ? (Number(m[1]) * Number(m[2])) / 1e6 : 0;
};
/** Значения потока, о которых сервер молчит; у основного разрешение и частота — камеры. */
export function streamDefaults(camera: Unit, main: boolean, own: Get): Readonly<Record<string, unknown>> {
  const { res: cameraRes, fps: cameraFps } = camera.properties;
  const res = own("res") ?? (main ? cameraRes : undefined);
  const fps = own("fps") ?? (main ? cameraFps : undefined);
  return {
    res,
    fps,
    codec: "H.264",
    codecProfile: main ? "high" : "main",
    bitrateMode: "vbr",
    bitrateKbps: Math.max(256, Math.round((pixels(res) * 1000) / 128) * 128),
    quality: 5,
    gopFrames: 2 * (Number(fps) || (main ? 25 : 12)),
    enabled: true,
    ...(main && { resOptions: camera.properties["resOptions"] }),
    liveUse: true,
  };
}

/** Значения потока с правками черновика. */
export function useStream(camera: Unit, stream: Unit, main: boolean) {
  const draft = useDrafts((s) => s.drafts[stream.uid]);
  const own: Get = (name) => shown(stream, draft, name === "name" ? ["name"] : ["properties", name]);
  const defaults = streamDefaults(camera, main, own);
  const get: Get = (name) => own(name) ?? defaults[name];
  const set = (name: string, value: unknown) =>
    editUnit(stream, ["properties", name], value === "" ? undefined : value);
  return { get, set };
}

/** Варианты, которые сообщила камера. */
export function optionsOf(get: Get, name: string): (string | number)[] {
  const list = get(name);
  return Array.isArray(list) ? list.filter((x) => typeof x === "string" || typeof x === "number") : [];
}
export const plain = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
