import { useId, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { Switch } from "../Field";
import { RefField } from "../RefField";
import { editAdd, useAdd } from "./store";

interface Props {
  domainId: string;
  /** Настройки можно взять с другой камеры */
  template?: boolean;
  children: ReactNode;
}
const CAMERAS = { "x-ref": { implements: ["vms.camera/1"], scope: "domain" } };
const CONFIGS = ["current", "default", "template"] as const;

/** Низ вкладки: с какими настройками добавить и «В план». */
export function TabFoot({ domainId, template = false, children }: Props) {
  const t = useT();
  const config = useAdd((s) => s.config);
  const from = useAdd((s) => s.template);
  const send = useAdd((s) => s.send);
  const configId = useId();
  const sendId = useId();
  return (
    <div className="plan-left-ft dev-footer-manual dev-foot-col">
      <div className="dev-foot-row">
        <label htmlFor={configId} style={{ margin: 0 }}>
          {t("add.config")}
        </label>
        <select
          id={configId}
          value={config === "template" && !template ? "current" : config}
          style={{ width: "auto" }}
          onChange={(e) => editAdd({ config: CONFIGS.find((c) => c === e.target.value) ?? "current" })}
        >
          {CONFIGS.filter((c) => template || c !== "template").map((c) => (
            <option key={c} value={c}>
              {t(`add.config.${c}`)}
            </option>
          ))}
        </select>
        {template && config === "template" && (
          <span style={{ minWidth: 220 }}>
            <RefField
              id="add-template"
              schema={CAMERAS}
              value={from ? [from] : []}
              multiple={false}
              bad={!from}
              empty={t("add.config.pick")}
              self={{ uid: "", domainId }}
              onChange={([uid = ""]) => editAdd({ template: uid })}
            />
          </span>
        )}
        <Switch on={send} labelId={sendId} onChange={() => editAdd({ send: !send })} />
        <span id={sendId}>{t("add.send")}</span>
        {children}
      </div>
      <span className="sub dev-send-hint">{t(send ? "add.sendOn" : "add.sendOff")}</span>
    </div>
  );
}
