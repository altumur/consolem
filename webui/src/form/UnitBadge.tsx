import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";

/** Плашка состояния: «Включён · есть сигнал». */
export function UnitBadge({ unit }: { unit: Unit }) {
  const t = useT();
  const enabled = unit.properties["enabled"];
  const { link, observed } = unit.status ?? {};
  const { fault, licenseExceeded } = observed ?? {};
  const lost = link === "offline";
  const why = fault === "auth" || fault === "conn" || fault === "drv" ? `: ${t(`badge.fault.${fault}`)}` : "";
  const parts: string[] = [];
  if (enabled !== undefined) parts.push(t(enabled === false ? "badge.off" : "badge.on"));
  if (enabled !== false && lost) parts.push(t("badge.lost") + why);
  if (enabled !== false && link === "online") parts.push(t("badge.online"));
  if (licenseExceeded === true) parts.push(t("badge.license"));
  if (!parts.length) return null;
  const bad = enabled === false || lost || licenseExceeded === true;
  return <span className={bad ? "bd off" : "bd"}>{parts.join(" · ")}</span>;
}
