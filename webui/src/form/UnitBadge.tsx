import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";

/** Плашка состояния: «Включён · есть сигнал». */
export function UnitBadge({ unit }: { unit: Unit }) {
  const t = useT();
  const enabled = unit.properties["enabled"];
  const { link, observed } = unit.status ?? {};
  const { fault, licenseExceeded, disabledByRuleId } = observed ?? {};
  const license = licenseExceeded === true;
  const on = enabled !== false && !disabledByRuleId && !license;
  const lost = on && link === "offline";
  const why = fault === "auth" || fault === "conn" || fault === "drv" ? `: ${t(`badge.fault.${fault}`)}` : "";
  const parts: string[] = [];
  if (disabledByRuleId) parts.push(t("badge.byRule"));
  else if (enabled !== undefined) parts.push(t(on ? "badge.on" : "badge.off"));
  if (lost) parts.push(t("badge.lost") + why);
  else if (on && link === "online") parts.push(t("badge.online"));
  if (license) parts.push(t("badge.license"));
  if (!parts.length) return null;
  const bad = !on || lost;
  return <span className={bad ? "bd off" : "bd"}>{parts.join(" · ")}</span>;
}
