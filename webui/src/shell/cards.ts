import type { Unit } from "../core/api/gen/contract.schemas";
import type { ProfileCard } from "../core/kinds/card";
import type { System } from "../core/kinds/system";

// Новая карточка — строка здесь. Убрать строку — объект откроется формой по схеме
const CARDS: ProfileCard[] = [];

/** Карточка объекта; null — форма по схеме. */
export function cardFor(system: System, unit: Unit, cards = CARDS): ProfileCard | null {
  const profiles = system.kinds.get(unit.kind)?.implements ?? [];
  const card = cards.find((c) => c.for === `kind:${unit.kind}` || profiles.includes(c.for));
  return card?.tabs(unit, system).length ? card : null;
}
