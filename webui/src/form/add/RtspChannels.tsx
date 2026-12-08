import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { channelModel, channelsOf, channelUrl, type Device } from "./device";

/** Регистратор RTSP: адрес каждого канала. Одна камера — подсказка о потоках. */
export function RtspChannels({ device, onChange }: { device: Device; onChange: (device: Device) => void }) {
  const t = useT();
  const system = useSystem();
  const n = channelsOf(system, device);
  if (n < 2) return <p className="full rtsp-ch-hint">{t("add.rtspHint")}</p>;
  return (
    <div className="full rtsp-ch">
      <div className="rtsp-ch-hd">
        <b>{t("add.channels")}</b>
        <span>{t("add.channelsAbout", { model: channelModel(n), n })}</span>
      </div>
      <div className="rtsp-ch-list">
        {Array.from({ length: n }, (_, i) => i + 1).flatMap((i) => [
          <label key={`l${i}`} htmlFor={`add-ch${i}`}>
            {t("add.channel", { n: i })}
          </label>,
          <input
            key={i}
            id={`add-ch${i}`}
            className={device.channelUrls[i]?.trim() ? "own" : ""}
            value={device.channelUrls[i] ?? ""}
            placeholder={channelUrl({ ...device, channelUrls: {} }, i) || t("add.channelLater")}
            onChange={(e) => onChange({ ...device, channelUrls: { ...device.channelUrls, [i]: e.target.value } })}
          />,
        ])}
      </div>
      <p className="rtsp-ch-hint">{t("add.channelsHint")}</p>
    </div>
  );
}
