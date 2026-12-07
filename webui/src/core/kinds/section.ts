import type { ComponentType } from "react";

/** Экран раздела рельса. */
export interface SectionScreen {
  /** Список слева, на месте дерева: корень — <aside>. Нет — раздел во всю ширину */
  Aside?: ComponentType;
  /** Содержимое <main> */
  Main: ComponentType;
}
