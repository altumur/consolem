import type { ReactNode } from "react";
import { useT } from "../../../core/i18n/I18n";
import type { MessageKey } from "../../../core/i18n/languages";
import { useStreamText } from "./useStreamText";
import { optionsOf, plain, type Declared, type Get } from "./useStream";

export function Value({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "cv-f cv-f-url" : "cv-f"}>
      <label>{label}</label>
      <div className={wide ? "cv-ro cv-ro-url" : "cv-ro"}>{children}</div>
    </div>
  );
}

/** Параметры самой камеры — текстом; только те, что объявила система. */
export function DeviceValues({ get, shown }: { get: Get; shown: Declared }) {
  const t = useT();
  const text = useStreamText();
  const rows: [name: string, MessageKey, string][] = [
    ["codec", "cam.stream.codec", text.codec(get)],
    ["res", "cam.stream.res", text.res(get)],
    ["fps", "cam.stream.fps", plain(get("fps")) || "—"],
    ["bitrateKbps", "cam.stream.bitrate", text.bitrate(get) || "—"],
    ["gopFrames", "cam.stream.gop", t("cam.stream.gopText", { n: Number(get("gopFrames")) })],
  ];
  return rows
    .filter(([name]) => shown(name))
    .map(([, key, value]) => (
      <Value key={key} label={t(key)}>
        {value}
      </Value>
    ));
}

/** Поток текстом; url — строка адреса RTSP. */
export function StreamValues({ get, url, declared }: { get: Get; url: ReactNode; declared: Declared }) {
  const t = useT();
  const yes = (name: string) => t(get(name) === false ? "common.no" : "common.yes").toLowerCase();
  return (
    <div className="cv-g">
      {optionsOf(get, "streamingIdOptions").length > 0 && (
        <Value label={t("cam.stream.number")}>{plain(get("streamingId")) || "—"}</Value>
      )}
      {url}
      <Value label={t("cam.stream.enabled")}>{yes("enabled")}</Value>
      <DeviceValues get={get} shown={declared} />
      {optionsOf(get, "deviceProfileOptions").length > 0 && (
        <Value label={t("cam.stream.profile")}>{plain(get("deviceProfile")) || t("cam.stream.byDriver")}</Value>
      )}
      <Value label={t("cam.stream.live")}>{yes("liveUse")}</Value>
    </div>
  );
}
