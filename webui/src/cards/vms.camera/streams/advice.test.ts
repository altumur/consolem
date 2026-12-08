import { expect, test } from "vitest";
import { adviceFor } from "./advice";

const keys = (p: Parameters<typeof adviceFor>[0], main: boolean) => adviceFor(p, main).map((a) => a.key);

test("хорошие параметры — советов нет; чего нет, о том не советуем", () => {
  expect(keys({ res: "1920x1080", fps: 25, bitrateKbps: 4096, gopFrames: 50 }, true)).toEqual([]);
  expect(keys({ res: undefined, fps: undefined, bitrateKbps: undefined, gopFrames: undefined }, false)).toEqual([]);
});

test("низкий битрейт, редкий опорный кадр", () => {
  expect(keys({ res: "1920x1080", fps: 25, bitrateKbps: 512, gopFrames: 100 }, true)).toEqual([
    "cam.stream.lowBitrate",
    "cam.stream.rareKeyframe",
  ]);
});

test("второй поток — для детекторов: кадры и разрешение", () => {
  expect(keys({ res: "1920x1080", fps: 5, bitrateKbps: 4096, gopFrames: 10 }, false)).toEqual([
    "cam.stream.lowFps",
    "cam.stream.badRes",
  ]);
});
