import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { clusterOf, shortName } from "../../../tree/topology/graph";

/** Копия — это кластер: второй сервер того же кластера не предлагают. */
export const clusterKey = (server: Unit) => clusterOf(server.name) ?? server.uid;

export function useServerLabel() {
  const t = useT();
  return ({ name }: Unit) => {
    const cluster = clusterOf(name);
    return cluster === null ? name : `${shortName(name)} · ${t("rec.target.cluster", { name: cluster })}`;
  };
}
/** «Центр», «Склады»: занятые кластеры; сервер без кластера не называем. */
export const clusterNames = (servers: readonly Unit[]) =>
  [...new Set(servers.flatMap((s) => clusterOf(s.name) ?? []))].map((name) => `«${name}»`).join(", ");
