import { createStore } from "zustand/vanilla";
import type { Unit, UnitKind } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { drafts } from "../../../core/draft/drafts";
import type { MessageKey } from "../../../core/i18n/languages";
import type { CardMenuItem } from "../../../core/kinds/card";
import type { System } from "../../../core/kinds/system";
import { sendMode, type SendMode } from "../sendMode";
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

/** Почему команду камере не дать. */
export function whyNot(what: Command, unit: Unit, mode: SendMode): MessageKey | null {
  if (mode.rtsp) return "cam.cfg.rtsp";
  if (unit.status?.link === "offline" || unit.properties["enabled"] === false) return "cam.cfg.offline";
  if (mode.recorder && mode.late) return "cam.cfg.recorderLate";
  if (what === "readConfig") return mode.on ? null : "cam.cfg.already";
  if (!shown(unit, drafts.getState().drafts[unit.uid], ["properties", "model"])) return "cam.cfg.noModel";
  return mode.recorder && !mode.on ? "cam.cfg.recorderOff" : null;
}

const ITEMS = [
  { id: "defaults", label: "cam.cfg.resetMenu", icon: "rotate-ccw" },
  { id: "readConfig", label: "cam.cfg.loadMenu", icon: "download" },
] as const;

/** Пункты меню камеры: «Сбросить к умолчаниям…» и «Загрузить настройки с устройства…». */
export const deviceItems = ({ actions = [] }: UnitKind, { kinds }: System): CardMenuItem[] =>
  ITEMS.filter(({ id }) => actions.some((a) => a.id === id)).map((item) => ({
    ...item,
    why: (unit, read) =>
      whyNot(item.id, unit, sendMode(unit, read(unit.parentId ?? ""), drafts.getState().drafts, kinds)),
    run: (uid) => asked.setState({ uid, command: item.id }, true),
  }));
