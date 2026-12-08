import { useQuery } from "@tanstack/react-query";
import { listLicenseKeys } from "../api/gen/contract";
import type { LicenseKey } from "../api/gen/contract.schemas";
import { useT } from "../i18n/I18n";
import { useSystem } from "../kinds/SystemProvider";
import { restOf, type Feature } from "./rest";

/** Ключ домена: null — ключа нет, undefined — не прочитан или система ключей не показывает. */
export function useDomainKey(domainId: string | null): LicenseKey | null | undefined {
  const { can } = useSystem();
  const { data } = useQuery({
    queryKey: ["licenseKeys"],
    enabled: can("listLicenseKeys") && domainId !== null,
    queryFn: () => listLicenseKeys(),
  });
  if (!data || domainId === null) return undefined;
  return data.items.find((k) => k.domainIds.includes(domainId)) ?? null;
}

export const DAY = 24 * 3600_000;
/** Ключ и остатки словами. */
export function useLicenseText() {
  const t = useT();
  const total = (n: number | null) => (n === null ? t("lic.unlimited") : String(n));
  return {
    total,
    rest: (f: Feature, domainId: string) => {
      const rest = restOf(f, domainId);
      if (rest.type === "free") return total(rest.n);
      return t(rest.type === "lack" ? "lic.lack" : "lic.overLimit", { n: rest.n });
    },
    state: (key: LicenseKey | null, now: number) => {
      if (!key) return t("lic.state.missing");
      const { state, expiresAt } = key;
      if (state === "expiring" && expiresAt)
        return t("lic.state.expiring", { n: Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / DAY)) });
      return t(`lic.state.${state === "expiring" ? "active" : state}`);
    },
  };
}
