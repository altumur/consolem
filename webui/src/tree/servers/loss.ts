import type { Unit } from "../../core/api/gen/contract.schemas";

export const OWN = ["macros", "layouts", "maps", "groups", "roles", "users"] as const;
export type Own = (typeof OWN)[number];
/** Сколько настроек, созданных на серверах, пропадёт. null — не все серверы сказали. */
export function lossOf(servers: readonly Unit[]): { what: Own; n: number }[] | null {
  const own = servers.map((s) => (s.status?.observed?.["ownConfig"] ?? {}) as Partial<Record<Own, number>>);
  if (own.some((c) => OWN.some((k) => typeof c[k] !== "number"))) return null;
  return OWN.map((what) => ({ what, n: own.reduce((sum, c) => sum + (c[what] ?? 0), 0) })).filter((x) => x.n > 0);
}
