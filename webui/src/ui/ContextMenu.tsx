import { ContextMenu as Base } from "@base-ui/react/context-menu";
import type { ReactElement } from "react";
import { MenuPopup, type MenuEntry } from "./Menu";

/** Меню правой кнопки над областью. Пусто — меню нет. */
export function ContextMenu({ items, area }: { items: MenuEntry[]; area: ReactElement }) {
  return (
    <Base.Root>
      <Base.Trigger render={area} />
      {items.length > 0 && <MenuPopup items={items} offset={0} />}
    </Base.Root>
  );
}
