import type { ComponentType, ReactNode } from "react";
import type { useT } from "../i18n/I18n";
import type { Place } from "../nav/link";
import type { System } from "./system";

interface Found {
  title: string;
  sub: string;
  place: Place;
  /** Группа в списке найденного; нет — «Настройки» */
  head?: string;
}

/** Экран раздела рельса. */
export interface SectionScreen {
  /** Список слева, на месте дерева: корень — <aside>. Нет — раздел во всю ширину */
  Aside?: ComponentType;
  /** Содержимое <main> */
  Main: ComponentType;
  /** Работает всё время, пока раздел есть на рельсе */
  Background?: ComponentType;
  /** Что общий поиск находит в разделе: страницы, настройки */
  finds?: (system: System, t: ReturnType<typeof useT>) => Found[];
  /** Набранное в общем поиске сужает сам раздел, а не дерево */
  filters?: boolean;
  /** Поле поиска в шапке вместо общего; общее раздел получает и может вернуть */
  Search?: ComponentType<{ common: ReactNode }>;
}
