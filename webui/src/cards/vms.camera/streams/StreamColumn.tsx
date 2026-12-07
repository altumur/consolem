import type { ReactNode } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { usePending } from "../../../core/deletion/deletion";
import { shown } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import type { MessageKey } from "../../../core/i18n/languages";
import { canDelete, canRename } from "../../../core/kinds/abilities";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { NameField } from "../../../form/SchemaCard";
import type { FieldSchema } from "../../../form/schema";
import { UnitField } from "../../../form/SchemaFields";
import { useUnitSchema } from "../../../form/useUnitSchema";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { adviceFor } from "./advice";
import { useStreamText } from "./useStreamText";

interface Props {
  stream: Unit;
  /** Потоки камеры: номер потока устройства может занять другой */
  streams: readonly Unit[];
  main: boolean;
  /** Адрес RTSP камеры */
  cameraUrl: string;
  rtsp: boolean;
  editing: boolean;
  /** Консоль пишет параметры в камеру */
  send: boolean;
  onRemove: () => void;
}

/** Один поток камеры: параметры текстом или полями. */
export function StreamColumn(props: Props) {
  const { stream, main, editing, send, onRemove } = props;
  const t = useT();
  const system = useSystem();
  const schema = useUnitSchema(stream);
  const get = useGet(stream);
  const pending = usePending(stream.uid);
  const state = get("enabled") === false ? "off" : stream.status?.link === "offline" ? "bad" : "ok";
  if (!schema) return null;
  return (
    <div className="cv-col" role="group" aria-label={stream.name}>
      <div className="cv-col-h">
        <b>{shownName(get) || stream.name}</b>
        {main && <span className="sub">{t("cam.stream.main")}</span>}
        <span className={`pf-st ${state}`}>{t(`cam.io.${state}`)}</span>
        {editing && send && !main && canDelete(system, stream.kind) && (
          <Button
            small
            className="btn-icon"
            disabled={pending !== undefined}
            aria-label={t("cam.stream.remove", { name: stream.name })}
            onClick={onRemove}
          >
            <Icon name="trash" />
          </Button>
        )}
      </div>
      <div className="cv-g">
        {editing ? <Edit {...props} schema={schema} get={get} /> : <View {...props} schema={schema} get={get} />}
      </div>
      {editing && send && <AdviceList get={get} main={main} />}
    </div>
  );
}

type Get = (name: string) => unknown;
type BodyProps = Props & { schema: FieldSchema; get: Get };

function useGet(stream: Unit): Get {
  const draft = useDrafts((s) => s.drafts[stream.uid]);
  return (name) => shown(stream, draft, name === "name" ? ["name"] : ["properties", name]);
}
const shownName = (get: Get) => {
  const name = get("name");
  return typeof name === "string" ? name : "";
};
const options = (get: Get, name: string): (string | number)[] => {
  const list = get(name);
  return Array.isArray(list) ? list.filter((x) => typeof x === "string" || typeof x === "number") : [];
};

function Value({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cv-f">
      <span className="sub">{label}</span>
      <div className="cv-ro">{children}</div>
    </div>
  );
}

/** Параметры самой камеры — текстом. */
function DeviceValues({ get }: { get: Get }) {
  const t = useT();
  const text = useStreamText();
  const gop = Number(get("gopFrames"));
  const rows: [MessageKey, string][] = [
    ["cam.stream.codec", text.codec(get) || "—"],
    ["cam.stream.res", text.res(get)],
    ["cam.stream.fps", text.fps(get)],
    ["cam.stream.bitrate", text.bitrate(get) || "—"],
    ["cam.stream.gop", gop ? t("cam.stream.gopText", { n: gop }) : "—"],
  ];
  return rows.map(([key, value]) => (
    <Value key={key} label={t(key)}>
      {value}
    </Value>
  ));
}

const hasUrl = ({ rtsp, cameraUrl, streams }: Props) =>
  rtsp || cameraUrl !== "" || streams.some((s) => s.properties["rtspUrl"]);

function View({ get, main, cameraUrl, ...rest }: BodyProps) {
  const t = useT();
  const yes = (on: boolean) => t(on ? "common.yes" : "common.no");
  const plain = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const url = main ? cameraUrl || "—" : plain(get("rtspUrl")) || t("cam.stream.cameraUrl");
  return (
    <>
      {options(get, "streamingIdOptions").length > 0 && (
        <Value label={t("cam.stream.number")}>{plain(get("streamingId")) || "—"}</Value>
      )}
      {hasUrl({ ...rest, main, cameraUrl }) && <Value label={t("cam.stream.url")}>{url}</Value>}
      <Value label={t("cam.stream.enabled")}>{yes(get("enabled") !== false)}</Value>
      <DeviceValues get={get} />
      {options(get, "deviceProfileOptions").length > 0 && (
        <Value label={t("cam.stream.profile")}>{plain(get("deviceProfile")) || t("cam.stream.byDriver")}</Value>
      )}
      <Value label={t("cam.stream.live")}>{yes(get("liveUse") !== false)}</Value>
    </>
  );
}

function Edit(props: BodyProps) {
  const { stream, streams, main, send, schema, get } = props;
  const t = useT();
  const system = useSystem();
  // Поле потока: варианты, которые сообщила камера, — списком
  const field = (name: string, label: MessageKey, more: FieldSchema = {}) => {
    const own = schema.properties?.[name];
    if (!own) return null;
    return (
      <UnitField
        key={name}
        unit={stream}
        parent={schema}
        path={["properties", name]}
        schema={{ ...own, ...more }}
        locked={false}
        label={t(label)}
      />
    );
  };
  const listed = (name: string, label: MessageKey, from: string) => {
    const list = options(get, from);
    return list.length > 0 ? field(name, label, { enum: list }) : null;
  };
  const number = get("streamingId");
  const busy =
    number !== stream.properties["streamingId"] &&
    streams.find((s) => s !== stream && s.properties["streamingId"] === number);
  const mjpeg = get("codec") === "MJPEG";
  return (
    <>
      {canRename(system, stream) && <NameField unit={stream} />}
      {listed("streamingId", "cam.stream.number", "streamingIdOptions")}
      {busy && (
        <small className="sub cv-sid-swap" role="status">
          {t("cam.stream.swap", { n: Number(number), name: busy.name })}
        </small>
      )}
      {!main && hasUrl(props) && field("rtspUrl", "cam.stream.url")}
      {field("enabled", "cam.stream.enabled", { default: true })}
      {listed("deviceProfile", "cam.stream.profile", "deviceProfileOptions")}
      {send ? (
        <>
          {field("codec", "cam.stream.codec")}
          {!mjpeg && field("codecProfile", "cam.stream.codecProfile")}
          {!mjpeg && field("smartCodec", "cam.stream.smart")}
          {listed("res", "cam.stream.res", "resOptions") ?? field("res", "cam.stream.res")}
          {field("fps", "cam.stream.fps")}
          {field("bitrateMode", "cam.stream.mode")}
          {field("bitrateKbps", get("bitrateMode") === "cbr" ? "cam.stream.bitrate" : "cam.stream.maxBitrate")}
          {get("bitrateMode") === "vbr" &&
            field("quality", "cam.stream.quality", {
              enum: QUALITY,
              "x-enum-labels": Object.fromEntries(
                QUALITY.map((q) => [q, { text: t(`cam.stream.quality.${q}`), lang: "" }]),
              ),
            })}
          {field("gopFrames", "cam.stream.gopEvery")}
        </>
      ) : (
        <DeviceValues get={get} />
      )}
      {field("liveUse", "cam.stream.live", { default: true })}
    </>
  );
}
const QUALITY: (1 | 2 | 3 | 4 | 5 | 6)[] = [6, 5, 4, 3, 2, 1];

function AdviceList({ get, main }: { get: Get; main: boolean }) {
  const t = useT();
  const text = useStreamText();
  const [res, fps, bitrateKbps, gopFrames] = ["res", "fps", "bitrateKbps", "gopFrames"].map(get);
  const list = adviceFor({ res, fps, bitrateKbps, gopFrames }, main);
  if (!list.length) return null;
  return (
    <ul className="cv-warn">
      {list.map((a) => (
        <li key={a.key}>
          {a.key === "cam.stream.lowBitrate" ? t(a.key, { res: a.res, rate: text.kbps(a.kbps) }) : t(a.key)}
        </li>
      ))}
    </ul>
  );
}
