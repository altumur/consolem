import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

// Запись общая с прежней консолью
const KEY = "cfg.favs.v1";
const MAX = 200;
interface Favorite {
  id: string;
  name: string;
  slice: string;
  [more: string]: unknown;
}
function read(): Favorite[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter(isFavorite).slice(0, MAX) : [];
  } catch {
    return [];
  }
}
const isFavorite = (f: unknown): f is Favorite =>
  typeof f === "object" && f !== null && "id" in f && typeof f.id === "string" && "name" in f;

const favorites = createStore<{ list: Favorite[]; open: boolean }>(() => ({ list: read(), open: false }));
export const useFavorites = () => useStore(favorites, (s) => s.list);

export const useFavoritesOpen = () => useStore(favorites, (s) => s.open);
export const toggleFavoritesOpen = () => favorites.setState((s) => ({ open: !s.open }));

/** Добавить в избранное или убрать; true — добавлен, панель раскрывается. */
export function toggleFavorite(favorite: Pick<Favorite, "id" | "name" | "slice">) {
  const was = favorites.getState().list;
  const rest = was.filter((f) => f.id !== favorite.id);
  const list = rest.length < was.length ? rest : [favorite, ...was].slice(0, MAX);
  const added = rest.length === was.length;
  favorites.setState(added ? { list, open: true } : { list });
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Живёт до перезагрузки
  }
  return added;
}
