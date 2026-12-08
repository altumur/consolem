import { useIntl } from "react-intl";
import { useT } from "../../../core/i18n/I18n";

type Get = (name: string) => unknown;

/** Параметры потока словами. */
export function useStreamText() {
  const t = useT();
  const intl = useIntl();
  const plain = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const res = (get: Get) => plain(get("res")).replace("x", "×") || "—";
  const fps = (get: Get) => {
    const v = Number(get("fps"));
    return v ? t("cam.stream.fpsText", { n: v }) : "—";
  };
  const kbps = (n: number) =>
    n < 1000
      ? t("cam.stream.kbps", { n })
      : t("cam.stream.mbps", {
          n: intl.formatNumber(n / 1000, { minimumFractionDigits: n % 1000 ? 1 : 0, maximumFractionDigits: 1 }),
        });
  const rate = (get: Get) => {
    const n = Number(get("bitrateKbps"));
    return n ? kbps(n) : "";
  };
  const bitrate = (get: Get) => {
    const value = rate(get);
    return value && t(get("bitrateMode") === "cbr" ? "cam.stream.cbrText" : "cam.stream.vbrText", { value });
  };
  const codec = (get: Get) => {
    const parts = [plain(get("codec"))];
    if (get("codec") !== "MJPEG") parts.push(plain(get("codecProfile")).replace(/^./, (c) => c.toUpperCase()));
    if (get("smartCodec") === true) parts.push(t("cam.stream.smartText"));
    return parts.filter(Boolean).join(" · ");
  };
  return {
    res,
    fps,
    kbps,
    bitrate,
    codec,
    /** «1920×1080 · 25 к/с · H.264 · 4,1 Мбит/с» */
    short: (get: Get) => [res(get), fps(get), plain(get("codec")), rate(get)].filter(Boolean).join(" · "),
    /** «H.264, 1920×1080, 25 к/с, переменный, до 4,1 Мбит/с» */
    full: (get: Get) => [plain(get("codec")), res(get), fps(get), bitrate(get)].filter(Boolean).join(", "),
  };
}
