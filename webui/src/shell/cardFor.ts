import type { Unit } from "../core/api/gen/contract.schemas";
import type { ProfileCard } from "../core/kinds/card";
import type { System } from "../core/kinds/system";

/** Карточка объекта; null — форма по схеме. */
export function cardFor(system: System, unit: Unit, cards: readonly ProfileCard[]): ProfileCard | null {
  const profiles = system.kinds.get(unit.kind)?.implements ?? [];
  const fits = (c: ProfileCard) => c.for === `kind:${unit.kind}` || profiles.includes(c.for);
  return cards.find((c) => fits(c) && c.tabs(unit, system, []).length) ?? null;
}
