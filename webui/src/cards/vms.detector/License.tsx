import { useQuery } from "@tanstack/react-query";
import { listLicenses } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useDomainKey, useLicenseText } from "../../core/licenses/useLicense";
import { useNav } from "../../core/nav/nav";

// Вид детектора → функция ключа: правило сервера, контракт его не отдаёт
const FEATURES: Readonly<Record<string, string>> = {
  lpr: "lpr",
  linecross: "videoAnalytics",
  abandoned: "videoAnalytics",
  disappeared: "videoAnalytics",
  crowd: "videoAnalytics",
  privacy: "privacyMasking",
};

/** Лицензия детектора; null — детектор её не занимает. */
export function useDetectorLicense(unit: Unit, on: boolean) {
  const { can } = useSystem();
  const text = useText();
  const code = FEATURES[String(unit.properties["detectorKind"])];
  const { domainId } = unit;
  const { data } = useQuery({
    queryKey: ["licenses", "domain", domainId],
    enabled: can("listLicenses") && code !== undefined && !!domainId,
    queryFn: () => listLicenses({ domainId: domainId ?? "" }),
  });
  const row = data?.items.find((x) => x.kind === code);
  if (!row) return null;
  const owners = row.owners ?? [];
  const { used, total } = row;
  // Список владельцев может быть обрезан: тогда молчим
  const whole = (row.ownersTotal ?? owners.length) <= owners.length;
  return {
    domainId: domainId ?? null,
    name: text(row.label) || row.kind,
    used,
    total: total ?? null,
    lacks: on && typeof total === "number" && used >= total && whole && !owners.includes(unit.uid),
  };
}

export function LicenseNote({ license }: { license: NonNullable<ReturnType<typeof useDetectorLicense>> }) {
  const t = useT();
  const { total } = useLicenseText();
  const { apps } = useSystem();
  const go = useNav((s) => s.go);
  const key = useDomainKey(license.domainId);
  return (
    <>
      {license.lacks && (
        <div className="nt err" role="status">
          {t("det.noLicense", { name: license.name })}
        </div>
      )}
      <p className="dw-lic">
        <span className="dw-lic-t">
          <span className="sub">{t("det.license")}</span> <b>{license.name}</b>{" "}
          {t("det.license.used", { used: license.used, total: total(license.total) })}
        </span>
        {apps.some((a) => a.id === "sys") && (
          <button
            type="button"
            className="lk lk-act"
            onClick={() =>
              go(
                { app: "sys", option: "lic", ...(key && { licenseKey: key.id }) },
                { link: true, domain: license.domainId },
              )
            }
          >
            {t("det.license.open")}
          </button>
        )}
      </p>
    </>
  );
}
