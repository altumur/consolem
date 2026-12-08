import { describe, expect, test } from "vitest";
import { fetchable, nextCue, seekCue, spanAt, type Span } from "./spans";
import { gatewayWords, isRetryable, sessionUrl, withDynamicH265 } from "./whep";

const span = (from: number, to: number, more: Partial<Span> = {}): Span => ({
  spanId: `${from}`,
  recordingId: "r",
  source: "live",
  backupOnly: false,
  fenced: false,
  from,
  to,
  ...more,
});

describe("отрезки записи", () => {
  const old = span(100, 200, { fenced: true });
  const main = span(150, 300);
  const next = span(500, 600);
  const all = [old, main, next];
  test("отсечённая эпоха — только если другой записи нет", () => {
    expect(spanAt(all, 160)).toBe(main);
    expect(spanAt(all, 110)).toBe(old);
    expect(spanAt(all, 400)).toBeUndefined();
  });
  test("дальше — запись на этот момент, выбранная или следующая", () => {
    expect(nextCue(all, 160, old)).toEqual({ at: 160, span: old });
    expect(nextCue(all, 250, old)).toEqual({ at: 250, span: main });
    expect(nextCue(all, 300)).toEqual({ at: 500, span: next });
    expect(nextCue(all, 600)).toBeNull();
  });
  test("выбрали момент: записи нет — следующая; после последней — живое", () => {
    const now = 10_000_000;
    expect(seekCue(all, 400, now, now)).toEqual({ at: 500, span: next });
    expect(seekCue(all, 700, now, now)).toBe("live");
    expect(seekCue(all, now, now, now)).toBe("live");
    // Запись шла, когда читали шкалу: решит сервер
    expect(seekCue(all, 700, now, 700)).toEqual({ at: 700, span: undefined });
    expect(seekCue([], 700, now, now)).toEqual({ at: 700, span: undefined });
  });
  test("закрепить: соседние минуты резерва и устройства — одним отрезком", () => {
    const spans = [
      span(0, 1000, { backupOnly: true }),
      span(3000, 4000, { source: "device" }),
      span(5000, 6000),
      span(9000, 9500, { source: "device" }),
    ];
    expect(fetchable(spans)).toEqual([
      { from: 0, to: 4000 },
      { from: 9000, to: 9500 },
    ]);
  });
});

describe("шлюз видео", () => {
  test("адрес отбоя считается от двери шлюза", () => {
    expect(sessionUrl("https://gw/a/whep/cam", "/whep/session/1")).toBe("https://gw/a/whep/session/1");
    expect(sessionUrl("https://gw/a/talk/spk", "x")).toBe("https://gw/a/x");
    expect(sessionUrl("https://gw/a/whep/cam", "https://other/1")).toBe("https://other/1");
  });
  test("повторяют, пока шлюз не готов; отказ потока — нет", () => {
    const answer = (status: number, text = "") => ({ status, text, location: "" });
    expect([0, 404, 500, 503].map((s) => isRetryable(answer(s)))).toEqual([true, true, true, true]);
    expect(isRetryable(answer(404, '{"error":"stream refused"}'))).toBe(false);
    expect(isRetryable(answer(400))).toBe(false);
    expect(gatewayWords(answer(400, '{"error":"bad","detail":"нет кодека"}'))).toBe("нет кодека");
    expect(gatewayWords(answer(400, "<html>"))).toBe("400");
  });
  test("номера H.265 ниже 96 переносятся в 96–127 вместе с rtx", () => {
    const sdp = [
      "m=video 9 UDP/TLS/RTP/SAVPF 96 49 50",
      "a=rtpmap:96 VP8/90000",
      "a=rtpmap:49 H265/90000",
      "a=fmtp:49 level-id=93",
      "a=rtpmap:50 rtx/90000",
      "a=fmtp:50 apt=49",
      "",
    ].join("\r\n");
    expect(withDynamicH265(sdp).split("\r\n")).toEqual([
      "m=video 9 UDP/TLS/RTP/SAVPF 96 97 50",
      "a=rtpmap:96 VP8/90000",
      "a=rtpmap:97 H265/90000",
      "a=fmtp:97 level-id=93",
      "a=rtpmap:50 rtx/90000",
      "a=fmtp:50 apt=97",
      "",
    ]);
  });
});
