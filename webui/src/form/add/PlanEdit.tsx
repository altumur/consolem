import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import {
  channelsOf,
  HUB,
  hasField,
  inputsOf,
  inputsRange,
  isCamera,
  isRtsp,
  modelSchema,
  withChannels,
  type Device,
} from "./device";
import { DeviceField, type FieldName } from "./DeviceField";
import { GEO, type Issue } from "./issues";
import { SendSwitch } from "./SendSwitch";
import { editRows, type PlanRow } from "./store";
import { useFacts } from "./useFacts";

/** Поля раскрытой строки плана. */
export function PlanEdit({ row, issues, busy }: { row: PlanRow; issues: readonly Issue[]; busy: boolean }) {
  const t = useT();
  const system = useSystem();
  const facts = useFacts(row.domainId);
  const id = useId();
  const { device } = row;
  const schema = modelSchema(system, device);
  const camera = isCamera(system, device.kind);
  const rtsp = isRtsp(system, device);
  const channels = channelsOf(system, device);
  const hand = row.source === "hand";
  const event = !camera && device.kind !== HUB && system.kinds.get(device.kind)?.implements?.includes("vms.pos/1");
  const put = (next: Device) => editRows(new Set([row.id]), () => ({ device: next }));
  const has = (name: FieldName) => hasField(schema, name);
  // Ошибки строки названы сверху; поле помечаем только там, где ошибку легко не найти
  const marked = issues.filter((i) => i.field === "identifier" || GEO.some((k) => k === i.field));
  const field = (name: FieldName, label?: string) => (
    <DeviceField
      className="dev-field"
      name={name}
      label={label}
      device={device}
      facts={facts}
      serverId={row.serverId}
      folder={row.folderId ?? ""}
      issues={marked}
      idNote={false}
      disabled={busy}
      onChange={put}
    />
  );
  const inputs = inputsRange(system, device);
  return (
    <>
      {event ? (
        <div className="dev-field">
          <label htmlFor={`${id}n`}>{t("add.f.name")}</label>
          <input
            id={`${id}n`}
            className="dev-inline-input"
            disabled
            placeholder={t("add.auto")}
            title={t("add.posName")}
          />
          <p className="dev-id-note">{t("add.posName")}</p>
        </div>
      ) : (
        field("name")
      )}
      <div className="plan-two">
        {field("vendor")}
        {field("model")}
      </div>
      {hand && hasField(schema, "channels") && (
        <Count
          label={t("add.f.channels")}
          value={String(channels)}
          disabled={busy}
          onChange={(v) =>
            put(
              rtsp
                ? withChannels(device, Number(v))
                : { ...device, values: { ...device.values, channels: Number(v) || 1 } },
            )
          }
        />
      )}
      {hand && inputs && (
        <Count
          label={t("add.f.inputs")}
          value={inputs.value}
          disabled={busy}
          bad={!inputsOf(system, device)}
          onChange={(v) => put({ ...device, values: { ...device.values, inputs: v } })}
        />
      )}
      {row.source !== "net" &&
        (rtsp
          ? field("rtsp", t(channels > 1 ? "add.f.rtspTemplate" : "add.f.manualRtsp"))
          : has("ip") && (
              <div className="plan-two">
                {field("ip")}
                {has("port") && field("port")}
              </div>
            ))}
      {field("identifier")}
      <div className="plan-two">
        {has("login") && field("login")}
        {has("password") && field("password")}
      </div>
      {camera && !rtsp && (
        <div className="dev-field">
          <label htmlFor={`${id}c`}>{t("add.config.label")}</label>
          <select
            id={`${id}c`}
            className="dev-inline-select"
            value={device.config}
            disabled={busy}
            onChange={(e) =>
              put({ ...device, config: e.target.value === "default" ? "default" : "current", template: "" })
            }
          >
            {(["current", "default", ...(device.config === "template" ? (["template"] as const) : [])] as const).map(
              (c) => (
                <option key={c} value={c}>
                  {t(`add.config.${c}`)}
                </option>
              ),
            )}
          </select>
        </div>
      )}
      {(camera || device.kind === HUB) && !rtsp && (
        <div className="plan-send">
          <SendSwitch on={device.send} disabled={busy} onChange={(send) => put({ ...device, send })} />
          <p className="sub dev-send-hint">{t(device.send ? "add.sendOn" : "add.sendOff")}</p>
        </div>
      )}
      {camera && (
        <>
          {field("archive")}
          {device.archive && field("record")}
          {device.archive && device.record === "sched" && field("schedule")}
          {field("folder")}
          <div className="plan-three">
            {field("lat")}
            {field("lon")}
            {field("azimuth")}
          </div>
        </>
      )}
    </>
  );
}

interface CountProps {
  label: string;
  value: string;
  bad?: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}
function Count({ label, value, bad = false, disabled, onChange }: CountProps) {
  const id = useId();
  return (
    <div className="dev-field">
      <label htmlFor={id}>{label}</label>
      <input
        key={value}
        id={id}
        className={bad ? "dev-inline-input dev-bad" : "dev-inline-input"}
        aria-invalid={bad || undefined}
        defaultValue={value}
        disabled={disabled}
        onBlur={(e) => {
          if (e.target.value !== value) onChange(e.target.value);
        }}
      />
    </div>
  );
}
