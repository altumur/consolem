import { useId, useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Icon } from "../../ui/Icon";
import { Suggest } from "../../ui/Suggest";
import { RefField } from "../RefField";
import { isGbt, modelSchema, modelsOf, RECORD, vendorsOf, withModel, withVendor, type Device } from "./device";
import type { Issue } from "./issues";
import type { Facts } from "./useFacts";

export type FieldName =
  | "vendor"
  | "model"
  | "ip"
  | "port"
  | "login"
  | "password"
  | "identifier"
  | "short"
  | "name"
  | "folder"
  | "archive"
  | "record"
  | "schedule"
  | "lat"
  | "lon"
  | "azimuth"
  | "rtsp";

const HINT: Partial<Record<FieldName, MessageKey>> = {
  login: "add.auto",
  identifier: "add.auto",
  short: "add.auto",
  name: "add.byDefault",
  lat: "add.notSet",
  lon: "add.notSet",
  azimuth: "add.notSet",
};
const FOLDERS = { "x-ref": { implements: ["core.folder/1"], scope: "domain" } };

interface Props {
  name: FieldName;
  device: Device;
  facts: Facts;
  /** Сервер, на который встанет устройство: от него — хранилища */
  serverId: string;
  issues?: readonly Issue[];
  disabled?: boolean;
  /** Класс поля в сетке */
  className?: string;
  /** Рядом с полем */
  after?: ReactNode;
  onChange: (device: Device) => void;
}
/** Поле устройства: подпись, ввод, ошибка. */
export function DeviceField({ name, device, facts, serverId, issues, disabled, className, after, onChange }: Props) {
  const t = useT();
  const system = useSystem();
  const text = useText();
  const id = useId();
  const schema = modelSchema(system, device).properties?.[name];
  const put = (value: string) => onChange({ ...device, [name]: value });
  const issue = issues?.find((x) => x.field === name && x.bad);
  const cls = issue ? "dev-inline-input dev-bad" : "dev-inline-input";
  const common = { id, disabled, "aria-invalid": issue ? true : undefined };
  const options = (list: readonly (readonly [string, string])[]) => (
    <select
      {...common}
      className="dev-inline-select"
      value={device[name]}
      onChange={(e) => {
        const value = e.target.value;
        const record = RECORD.find((r) => r === value);
        if (name === "record") onChange({ ...device, record: record ?? "none" });
        else put(value);
      }}
    >
      {list.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
  const control = () => {
    switch (name) {
      case "vendor":
      case "model": {
        const list = name === "vendor" ? vendorsOf(system, device.kind) : modelsOf(system, device.kind, device.vendor);
        const change = name === "vendor" ? withVendor : withModel;
        if (disabled) return <input {...common} type="text" className={cls} value={device[name]} readOnly />;
        return (
          <Suggest
            id={id}
            className={cls}
            value={device[name]}
            options={list}
            onChange={(v) => onChange(change(system, device, v))}
          />
        );
      }
      case "folder":
        return (
          <RefField
            id={id}
            schema={FOLDERS}
            value={device.folder ? [device.folder] : []}
            multiple={false}
            bad={false}
            empty={t("add.noFolder")}
            self={{ uid: "", domainId: facts.domainId }}
            onChange={([uid = ""]) => put(uid)}
          />
        );
      case "archive":
        return options([["", t("add.noArchive")], ...facts.archives(serverId).map((a) => [a.uid, a.name] as const)]);
      case "record":
        return options(facts.modes(device.archive).map((m) => [m, t(`add.record.${m}`)] as const));
      case "schedule":
        return options([["", "—"], ...facts.schedules.map((s) => [s.id, s.name] as const)]);
      case "password":
        return <Password id={id} value={device.password} disabled={disabled} onChange={put} />;
      default:
        return (
          <input
            {...common}
            type="text"
            inputMode={name === "port" ? "numeric" : undefined}
            className={cls}
            value={device[name]}
            placeholder={HINT[name] ? t(HINT[name]) : name === "ip" ? addressHint(schema?.examples) : undefined}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => put(e.target.value)}
          />
        );
    }
  };
  // Модель называет адрес по-своему: «Адрес потока», «Адрес USB-камеры»
  const label =
    name === "ip" && schema?.examples
      ? text(schema["x-label"])
      : name === "port" && isGbt(system, device)
        ? t("add.f.sipPort")
        : t(`add.f.${name}`);
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      {after ? (
        <div className="inline-field">
          {control()}
          {after}
        </div>
      ) : (
        control()
      )}
      {issue && <p className="dev-err">{t(issue.key, issue.values)}</p>}
    </div>
  );
}
const addressHint = (examples: readonly (string | number)[] | undefined) => String(examples?.[0] ?? "192.168.1.100");

function Password({
  id,
  value,
  disabled,
  onChange,
}: {
  id: string;
  value: string;
  disabled: boolean | undefined;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const label = t(shown ? "add.hidePassword" : "add.showPassword");
  return (
    <div className="dev-pass-wrap">
      <input
        id={id}
        className="dev-inline-input dev-pass-input"
        type={shown ? "text" : "password"}
        autoComplete="new-password"
        placeholder="****"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className={shown ? "dev-pass-toggle on" : "dev-pass-toggle"}
        aria-pressed={shown}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => setShown(!shown)}
      >
        <Icon name="eye" />
      </button>
    </div>
  );
}
