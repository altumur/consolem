import { createStore } from "zustand/vanilla";
import type { CardMenuItem } from "../../../core/kinds/card";
import type { Reported } from "./configRows";

/** Команды камеры: обе только читают. */
export type Command = "defaults" | "readConfig";
interface Asked {
  uid: string | null;
  command?: Command;
  /** Камера ответила: окно открыто */
  reported?: Reported;
}
/** Что выбрали в меню: карточка камеры спросит камеру и покажет окно. */
export const asked = createStore<Asked>(() => ({ uid: null }));
export const clearAsked = () => asked.setState({ uid: null }, true);

const item = (id: Command, label: CardMenuItem["label"]): CardMenuItem => ({
  id,
  label,
  run: (uid) => asked.setState({ uid, command: id }, true),
});
const ITEMS = [item("defaults", "cam.cfg.resetMenu"), item("readConfig", "cam.cfg.loadMenu")];

/** Пункты меню камеры: «Сбросить к умолчаниям…» и «Загрузить настройки с устройства…». */
export const deviceItems = (actions: readonly string[]) => ITEMS.filter(({ id }) => actions.includes(id));
