import { useQuery } from "@tanstack/react-query";
import { useT } from "../i18n/I18n";
import { useSystem } from "../kinds/SystemProvider";
import { shareOf, usedOf } from "./rest";
import { licenseKeysQuery } from "./useLicense";

/** Почему в домен больше не добавить серверов; null — можно. */
export function useServersReason(): (domainId: string) => string | null {
  const t = useT();
  const { can } = useSystem();
  const { data } = useQuery({ ...licenseKeysQuery, enabled: can("listLicenseKeys") });
  return (domainId) => {
    const key = data?.find((k) => k.domainIds.includes(domainId));
    const feature = key?.features.find((f) => f.code === "servers");
    if (!feature) return null;
    const { used, limit } = shareOf(feature, domainId);
    // Мешает та граница, до которой ближе: свой лимит домена или ключ
    const bounds = [
      ...(limit === null ? [] : [{ total: limit, used }]),
      ...(feature.total === null ? [] : [{ total: feature.total, used: usedOf(feature) }]),
    ].sort((a, b) => a.total - a.used - (b.total - b.used));
    const [near] = bounds;
    if (!near || near.total > near.used) return null;
    const { total } = near;
    if (total === 1) return t("lic.oneServer");
    return t("lic.noServers", { used: Math.min(total, near.used), total });
  };
}
