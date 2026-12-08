import type { ComponentType } from "react";
import type { Text, Unit, UnitKind } from "../api/gen/contract.schemas";
import type { Path, PlanRow } from "../draft/draft";
import type { MessageKey } from "../i18n/languages";
import type { System } from "./system";

/** Пункт меню объекта: «Ещё» в шапке и правый щелчок в дереве. */
export interface CardMenuItem {
  id: string;
  label: MessageKey;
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
  Card: ComponentType<{ unit: Unit; tab: string }>;
  /** Кнопки в шапке объекта */
  HeadActions?: ComponentType<{ unit: Unit }>;
  /** Свои пункты меню объекта */
  menu?: (kind: UnitKind) => readonly CardMenuItem[];
  /** Карточка создаёт содержимое сама: «Добавить» в шапке не нужна */
  ownAdd?: true;
  /** Значения свойств в плане, которые по схеме не прочитать */
  planValues?: Readonly<Record<string, ComponentType<{ value: unknown }>>>;
  /** Под таблицей плана: чем грозят правки объекта */
  PlanNote?: ComponentType<{ unit: Unit; rows: readonly PlanRow[] }>;
  /** Слова плана о месте правки и его значениях, если схема их не даёт */
  planText?: (path: Path, kind: UnitKind | undefined) => { label?: Text; values?: Record<string, Text> };
}
