import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Field } from "../Field";
import { modelFields, type Device } from "./device";

/** Поля, которые есть только у этой модели. */
export function ModelParams({ device, onChange }: { device: Device; onChange: (device: Device) => void }) {
  const t = useT();
  const system = useSystem();
  const fields = modelFields(system, device);
  if (!fields.length) return null;
  return (
    <div className="dev-model">
      <div className="full dev-model-hd">
        <b>{t("add.modelParams", { model: device.model || device.vendor })}</b>
      </div>
      {fields.map(([name, p]) => (
        <div key={name}>
          <Field
            name={name}
            schema={p}
            value={device.values[name] ?? p.default}
            onChange={(value) => onChange({ ...device, values: { ...device.values, [name]: value } })}
          />
          {p.description && <p className="sub dev-model-note">{p.description}</p>}
        </div>
      ))}
    </div>
  );
}
