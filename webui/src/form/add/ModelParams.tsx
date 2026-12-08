import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Field } from "../Field";
import { BrowseButton } from "../files/BrowseButton";
import { widgetOf, type Entry } from "../schema";
import { useFieldText } from "../useFieldText";
import { channelsOf, inputsOf, inputsRange, isRtsp, modelFields, modelSchema, type Device } from "./device";
import { SendSwitch } from "./SendSwitch";

interface Props {
  device: Device;
  /** Чьи папки показать в «Обзор…» */
  serverId: string;
  onChange: (device: Device) => void;
}
const setValue =
  ({ device, onChange }: Props, name: string) =>
  (value: unknown) =>
    onChange({ ...device, values: { ...device.values, [name]: value } });

/** Поля, которые есть только у этой модели. */
export function ModelParams(props: Props) {
  const t = useT();
  const system = useSystem();
  const { device } = props;
  const fields = modelFields(system, device).filter(
    ([name, p]) => !p["x-transient"] || (name === "channels" && !isRtsp(system, device)),
  );
  if (!fields.length) return null;
  return (
    <div className="dev-model">
      <div className="full dev-model-hd">
        <b>{t("add.modelParams", { model: device.model })}</b>
      </div>
      {fields.map((entry) => (
        <Param key={entry[0]} {...props} entry={entry} />
      ))}
    </div>
  );
}

function Param({ entry: [name, p], ...props }: Props & { entry: Entry }) {
  const id = useId();
  const text = useText();
  const fieldText = useFieldText();
  const { device } = props;
  const value = device.values[name] ?? p.default;
  const set = setValue(props, name);
  const label = fieldText.label(name, p);
  if (name === "channels") return <Channels {...props} label={label} />;
  if (widgetOf(p) === "switch") {
    const on = value === true;
    return (
      <div className="full dev-model-sw">
        <SendSwitch on={on} label={label} onChange={set} />
        <p className="sub dev-send-hint">{text(p["x-enum-labels"]?.[String(on)]) || p.description}</p>
      </div>
    );
  }
  if (p.format !== "server-folder" && p.format !== "server-file")
    return <Field name={name} schema={p} value={value} onChange={set} described />;
  const path = typeof value === "string" ? value : "";
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="gb-in">
        <input id={id} value={path} placeholder={p.examples?.map(String)[0]} onChange={(e) => set(e.target.value)} />
        <BrowseButton
          mode={p.format === "server-file" ? "file" : "folder"}
          allowNew={p.format === "server-folder"}
          source={{ serverId: props.serverId || null }}
          start={path}
          onPick={(picked) => set(picked)}
        />
      </div>
      {p.description && <div className="sub">{p.description}</div>}
    </div>
  );
}

function Channels({ label, ...props }: Props & { label: string }) {
  const t = useT();
  const id = useId();
  const system = useSystem();
  const p = modelSchema(system, props.device).properties?.["channels"];
  const n = channelsOf(system, props.device);
  const about = p?.description ?? "";
  return (
    <>
      <div>
        <label htmlFor={id}>{label}</label>
        <input
          key={n}
          id={id}
          type="number"
          min={p?.minimum ?? 1}
          max={p?.maximum ?? 64}
          defaultValue={n}
          title={t("add.channelsTip")}
          onBlur={(e) => setValue(props, "channels")(Number(e.target.value) || 1)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </div>
      <p className="full rtsp-ch-hint dev-model-note" aria-live="polite">
        {t(n < 2 ? "add.channelsOne" : about ? "add.channelsMany" : "add.channelsManyNamed", { n })}
        {about && ` ${about}`}
      </p>
    </>
  );
}

/** Виртуальная плата: сколько у неё входов. */
export function InputsField(props: Props) {
  const t = useT();
  const id = useId();
  const system = useSystem();
  const fieldText = useFieldText();
  const { device } = props;
  const range = inputsRange(system, device);
  if (!range) return null;
  const { lo, hi, value, schema } = range;
  const n = inputsOf(system, device);
  return (
    <>
      <div className="dev-slot">
        <label htmlFor={id}>{fieldText.label("inputs", schema)}</label>
        <input
          id={id}
          type="number"
          min={lo}
          max={hi}
          value={value}
          className={n ? undefined : "dev-bad"}
          aria-invalid={n ? undefined : true}
          title={schema.description}
          onChange={(e) => setValue(props, "inputs")(e.target.value)}
        />
      </div>
      <p className={`full rtsp-ch-hint dev-model-note${n ? "" : " dev-addr-warn"}`} aria-live="polite">
        {n ? t("add.inputsAbout", { n }) : t("add.err.inputs", { lo: String(lo), hi: String(hi) })}
      </p>
    </>
  );
}
