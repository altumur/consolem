import type { ComponentType } from "react";
import type { Text, Unit, UnitKind } from "../api/gen/contract.schemas";
import type { Path, PlanRow } from "../draft/draft";
import type { useT } from "../i18n/I18n";
import type { MessageKey } from "../i18n/languages";
import type { System } from "./system";

/** Пункт меню объекта: «Ещё» в шапке и правый щелчок в дереве. */
export interface CardMenuItem {
  id: string;
  label: MessageKey;
  icon?: "rotate-ccw" | "download";
  /** Почему пункт недоступен; read — прочитанный объект */
  why?: (unit: Unit, read: (uid: string) => Unit | undefined) => MessageKey | null;
  /** Объект уже открыт */
  run: (uid: string) => void;
}

/** Карточка профиля: своя вёрстка вместо формы по схеме. */
export interface ProfileCard {
  /** Профиль vms.camera/1 или код вида kind:ipsrv */
  for: string;
  /** Вкладки объекта; пусто — объект показывает форма по схеме */
  tabs: (unit: Unit, system: System, children: readonly Unit[]) => { id: string; label: MessageKey }[];
  /** Вкладки зависят от объектов под объектом */
  tabsByChildren?: true;
  /** Единственную вкладку тоже показать */
  oneTab?: true;
  Card: ComponentType<{ unit: Unit; tab: string }>;
  /** Кнопки в шапке объекта */
  HeadActions?: ComponentType<{ unit: Unit }>;
  /** Свои пункты меню объекта */
  menu?: (kind: UnitKind) => readonly CardMenuItem[];
  /** Значения свойств в плане, которые по схеме не прочитать */
  planValues?: Readonly<Record<string, ComponentType<{ value: unknown }>>>;
  /** То же, когда хватает текста */
  planWords?: Readonly<Record<string, (value: unknown, t: ReturnType<typeof useT>) => string>>;
  /** Под таблицей плана: чем грозят правки объекта */
  PlanNote?: ComponentType<{ unit: Unit; rows: readonly PlanRow[] }>;
  /** Слова плана о месте правки и его значениях, если схема их не даёт */
  planText?: (path: Path, kind: UnitKind | undefined) => { label?: Text; values?: Record<string, Text> };
}
