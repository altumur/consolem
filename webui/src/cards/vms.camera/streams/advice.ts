/** Совет по параметрам потока: ключ словаря и что в него подставить. */
export type Advice =
  | { key: "cam.stream.lowBitrate"; res: string; kbps: number }
  | { key: "cam.stream.rareKeyframe" | "cam.stream.lowFps" | "cam.stream.badRes" };

interface Params {
  res: unknown;
  fps: unknown;
  bitrateKbps: unknown;
  gopFrames: unknown;
}
const KBPS_PER_MP = { low: 700, good: 1000 };

export function adviceFor({ res, fps, bitrateKbps, gopFrames }: Params, main: boolean): Advice[] {
  const out: Advice[] = [];
  const size = /^(\d+)x(\d+)$/.exec(typeof res === "string" ? res : "");
  const [width, height] = [Number(size?.[1]), Number(size?.[2])];
  const mp = (width * height) / 1e6;
  const rate = Number(fps);
  if (size && Number(bitrateKbps) < mp * KBPS_PER_MP.low)
    out.push({ key: "cam.stream.lowBitrate", res: size[0].replace("x", "×"), kbps: Math.round(mp * KBPS_PER_MP.good) });
  if (Number(gopFrames) / rate > 2) out.push({ key: "cam.stream.rareKeyframe" });
  if (!main && rate < 6) out.push({ key: "cam.stream.lowFps" });
  if (!main && (width < 640 || width > 1280)) out.push({ key: "cam.stream.badRes" });
  return out;
}
