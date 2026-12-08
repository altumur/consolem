import { useT } from "../../../core/i18n/I18n";
import type { DeviceState } from "../deviceMap";

const LOOK = { offline: "st-nosignal", off: "st-off", run: "st-run" };
/** Связь устройства точкой. */
export function LinkDot({ state }: { state: DeviceState }) {
  const t = useT();
  const label = t(`rules.dot.${state}`);
  return <span className={`st-dot ${LOOK[state]}`} role="img" aria-label={label} title={label} />;
}
