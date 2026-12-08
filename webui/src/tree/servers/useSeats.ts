import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { shareOf, usedOf } from "../../core/licenses/rest";
import { useDomainKey } from "../../core/licenses/useLicense";
import { isCameraBox } from "./useServerMove";
import { useWaiting } from "./useWaiting";

/** Места для серверов в лицензии домена: почему эти серверы не войдут; пусто — войдут. */
export function useSeats(domainId: string) {
  const t = useT();
  const feature = useDomainKey(domainId)?.features.find((f) => f.code === "servers");
  const waiting = useWaiting(domainId).length;
  const own = feature && shareOf(feature, domainId);
  const caps = feature && own ? [[own.limit, own.used] as const, [feature.total, usedOf(feature)] as const] : [];
  // Тесное из двух: лимит домена и пул ключа
  const tight = caps
    .flatMap(([total, used]) => (total === null ? [] : [{ total, used: used + waiting }]))
    .toSorted((a, b) => a.total - a.used - (b.total - b.used))[0];
  return (servers: readonly (Unit | undefined)[]): string => {
    if (!tight) return "";
    const { used, total } = tight;
    const n = total - used;
    if (n <= 0)
      return total === 1 ? t("addsrv.seats.one") : t("addsrv.seats.none", { used: Math.min(total, used), total });
    // Коробка камеры места не занимает
    return servers.filter((s) => !s || !isCameraBox(s)).length > n ? t("addsrv.seats.few", { n }) : "";
  };
}
