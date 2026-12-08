import type { ComponentType } from "react";
import type { Unit } from "../api/gen/contract.schemas";
import type { PlanRow } from "../draft/draft";
import type { MessageKey } from "../i18n/languages";
import type { System } from "./system";

/** Карточка профиля: своя вёрстка вместо формы по схеме. */
export interface ProfileCard {
  /** Профиль vms.camera/1 или код вида kind:ipsrv */
  for: string;
  /** Вкладки объекта; пусто — объект показывает форма по схеме */
  tabs: (unit: Unit, system: System) => { id: string; label: MessageKey }[];
  Card: ComponentType<{ unit: Unit; tab: string }>;
  /** Кнопки в шапке объекта */
  HeadActions?: ComponentType<{ unit: Unit }>;
  /** Карточка создаёт содержимое сама: «Добавить» в шапке не нужна */
  ownAdd?: true;
  /** Значения свойств в плане, которые по схеме не прочитать */
  planValues?: Readonly<Record<string, ComponentType<{ value: unknown }>>>;
  /** Под таблицей плана: чем грозят правки объекта */
  PlanNote?: ComponentType<{ unit: Unit; rows: readonly PlanRow[] }>;
}
