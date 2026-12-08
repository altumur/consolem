import type { LicenseKey } from "../api/gen/contract.schemas";

export type Feature = LicenseKey["features"][number];
export interface DomainShare {
  used: number;
  limit: number | null;
}
export const shareOf = (f: Feature, domainId: string): DomainShare =>
  f.domains.find((d) => d.domainId === domainId) ?? { used: 0, limit: null };
export const usedOf = (f: Feature) => f.domains.reduce((sum, d) => sum + d.used, 0);

export type Rest =
  | { type: "free"; n: number | null }
  /** Занял больше своего лимита */
  | { type: "overLimit"; n: number }
  /** Все домены ключа заняли больше, чем в нём есть */
  | { type: "lack"; n: number };

/** Сколько ещё лицензий функции домен может взять: свободное в ключе, но не больше остатка своего лимита. */
export function restOf(f: Feature, domainId: string): Rest {
  const { used, limit } = shareOf(f, domainId);
  if (limit !== null && used > limit) return { type: "overLimit", n: used - limit };
  const free = f.total === null ? null : f.total - usedOf(f);
  if (free !== null && free < 0) return { type: "lack", n: -free };
  const own = limit === null ? null : limit - used;
  return { type: "free", n: free === null ? own : own === null ? free : Math.min(free, own) };
}
