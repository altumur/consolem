import { useQueries } from "@tanstack/react-query";
import { listLicenses } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";

// Какую функцию ключа занимает детектор: правило сервера, в контракте его нет
const FEATURE: Readonly<Record<string, string>> = {
  lpr: "lpr",
  linecross: "videoAnalytics",
  abandoned: "videoAnalytics",
  disappeared: "videoAnalytics",
  crowd: "videoAnalytics",
  privacy: "privacyMasking",
};

/** Кому лицензии не хватило: в домене заняты все, а объекта среди владельцев нет. */
export function useNoLicense(units: readonly Unit[]): (unit: Unit) => boolean {
  const { can } = useSystem();
  const domains = [...new Set(units.flatMap((u) => u.domainId ?? []))];
  const read = useQueries({
    queries: domains.map((domainId) => ({
      queryKey: ["licenses", domainId],
      enabled: can("listLicenses"),
      staleTime: 60_000,
      queryFn: () => listLicenses({ domainId }),
    })),
  });
  return ({ uid, domainId, properties }) => {
    if (properties["enabled"] === false) return false;
    const code = properties["detectorKind"];
    const feature = typeof code === "string" ? FEATURE[code] : undefined;
    const items = read[domains.indexOf(domainId ?? "")]?.data?.items;
    const row = feature === undefined ? undefined : items?.find((l) => l.kind === feature);
    if (!row || row.total === null) return false;
    const { used, total, owners = [], ownersTotal = owners.length } = row;
    return used >= total && ownersTotal <= owners.length && !owners.includes(uid);
  };
}
