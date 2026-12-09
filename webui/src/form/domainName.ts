import type { Unit } from "../core/api/gen/contract.schemas";
import { unitsQuery } from "../core/units/lists";

export const domainsQuery = unitsQuery({ implements: "core.domain/1" });

/** Имя домена: пустое или занятое другим доменом. Сервер этого не проверяет — консоль единственная проверка, как в старой. */
export function domainNameError(
  name: string,
  edited: boolean,
  uid: string,
  others: readonly Pick<Unit, "uid" | "name">[],
): "name.domainEmpty" | "name.domainTaken" | null {
  const key = name.trim().toLowerCase();
  if (!key) return "name.domainEmpty";
  return edited && others.some((d) => d.uid !== uid && d.name.trim().toLowerCase() === key) ? "name.domainTaken" : null;
}
