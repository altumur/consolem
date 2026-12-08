import { createStore } from "zustand/vanilla";
import type { CardMenuItem, ProfileCard } from "./card";
import type { System } from "./system";

const cards = createStore<{ list: readonly ProfileCard[] }>(() => ({ list: [] }));
/** Список карточек знает оболочка, а меню рисует и дерево. */
export function setMenuCards(list: readonly ProfileCard[]) {
  cards.setState({ list });
}

/** Пункты меню, которые добавляет карточка профиля. */
export function cardMenu({ kinds }: System, kind: string): readonly CardMenuItem[] {
  const found = kinds.get(kind);
  if (!found) return [];
  const card = cards.getState().list.find((c) => c.for === `kind:${kind}` || found.implements?.includes(c.for));
  return card?.menu?.(found) ?? [];
}
