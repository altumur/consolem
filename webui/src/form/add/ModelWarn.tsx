import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Icon } from "../../ui/Icon";
import { modelSchema, type Device } from "./device";

/** Ограничения модели: схема описывает её не так, как вид вообще. */
export function modelLimits(system: Parameters<typeof modelSchema>[0], device: Device): string {
  if (!device.vendor || !device.model) return "";
  const about = modelSchema(system, device).properties?.["model"]?.description;
  const usual = modelSchema(system, { ...device, vendor: "", model: "" }).properties?.["model"]?.description;
  return about && about !== usual ? about : "";
}
export function ModelWarn({ device }: { device: Device }) {
  const t = useT();
  const system = useSystem();
  const about = modelLimits(system, device);
  if (!about) return null;
  return (
    <span className="dev-warn-ic" role="img" tabIndex={0} aria-label={t("add.modelLimits")} title={about}>
      <Icon name="triangle-alert" size={16} />
    </span>
  );
}
