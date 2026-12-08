import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { channelModel, channelsOf, channelUrl, rtspUrls, tooManyUrls, withChannels, type Device } from "./device";

interface Props {
  device: Device;
  onChange: (device: Device) => void;
}
/** Камера или регистратор RTSP: число каналов, адрес, адрес каждого канала. */
export function RtspFields({ device, onChange }: Props) {
  const t = useT();
  const id = useId();
  const system = useSystem();
  const n = channelsOf(system, device);
  return (
    <>
      <div>
        <label htmlFor={`${id}n`}>{t("add.f.channels")}</label>
        <input
          key={n}
          id={`${id}n`}
          type="number"
          min={1}
          max={64}
          defaultValue={n}
          title={t("add.channelsTip")}
          onBlur={(e) => onChange(withChannels(device, Number(e.target.value)))}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </div>
      <div className="full">
        <label htmlFor={ADDRESS_ID}>{t(n > 1 ? "add.f.rtspTemplate" : "add.f.manualRtsp")}</label>
        <input
          id={ADDRESS_ID}
          value={device.rtsp}
          placeholder={t(n > 1 ? "add.rtspTemplateEx" : "add.rtspEx")}
          onChange={(e) => onChange({ ...device, rtsp: e.target.value })}
        />
        <p className="rtsp-ch-hint" aria-live="polite">
          {n > 1 ? t("add.rtspTemplateHint") : <UrlsHint device={device} />}
        </p>
      </div>
      {n > 1 && <Channels device={device} n={n} onChange={onChange} />}
    </>
  );
}
export const ADDRESS_ID = "devManIp";

function UrlsHint({ device }: { device: Device }) {
  const t = useT();
  const n = rtspUrls(device).length;
  if (tooManyUrls(device)) return <span className="rtsp-urls-bad">{t("add.rtspOver", { n })}</span>;
  return t(n > 1 ? "add.rtspStreams" : "add.rtspHint", { n });
}

function Channels({ device, n, onChange }: Props & { n: number }) {
  const t = useT();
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
