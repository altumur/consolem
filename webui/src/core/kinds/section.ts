import type { ComponentType, ReactNode } from "react";

/** Экран раздела рельса. */
export interface SectionScreen {
  /** Список слева, на месте дерева: корень — <aside>. Нет — раздел во всю ширину */
  Aside?: ComponentType;
  /** Содержимое <main> */
  Main: ComponentType;
  /** Поле поиска в шапке вместо общего; общее раздел получает и может вернуть */
  Search?: ComponentType<{ common: ReactNode }>;
}
