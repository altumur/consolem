import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import { modelOf, type Filter, type Item } from "../contents/items";

export const SCOPE_DIMS = ["kind", "server", "model"] as const;
export type ScopeDim = (typeof SCOPE_DIMS)[number];

/** Модель здесь — вместе с производителем. */
export const scopeValue = (item: Item, dim: ScopeDim) => (dim === "model" ? modelOf(item) : item[dim]);

/** Кому из отмеченных правка. skip — отбор по этому признаку не считать. */
export const inScope = (items: readonly Item[], scope: Filter, skip?: ScopeDim) =>
  items.filter((i) => SCOPE_DIMS.every((d) => d === skip || !scope[d] || scopeValue(i, d) === scope[d]));

const SOLO = [
  ["server", "vms.server/1"],
  ["domain", "core.domain/1"],
  ["folder", "core.folder/1"],
  ["archive", "vms.archive/1"],
  ["volume", "vms.volume/1"],
] as const;
/** Что настраивают по одному: общих полей у них нет даже между собой. */
export const soloOf = (system: System, kind: string) => SOLO.find(([, profile]) => isOf(system, kind, profile))?.[0];

/** Сколько каких, от частых к редким. */
export function tally<T>(list: readonly T[], of: (x: T) => string): [value: string, n: number][] {
  const counts = new Map<string, number>();
  for (const x of list) counts.set(of(x), (counts.get(of(x)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
