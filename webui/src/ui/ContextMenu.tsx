import { ContextMenu as Base } from "@base-ui/react/context-menu";
import type { ComponentProps, ReactElement } from "react";
import { MenuPopup, type MenuEntry } from "./Menu";

interface Props {
  items: MenuEntry[];
  area: ReactElement;
  look?: ComponentProps<typeof MenuPopup>["look"];
}
/** Меню правой кнопки над областью. Пусто — меню нет. */
export function ContextMenu({ items, area, look }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={area} />
      {items.length > 0 && <MenuPopup items={items} {...(look && { look, gap: 0 })} />}
    </Base.Root>
  );
}

// Поле и ссылка — со своим меню, Shift — меню браузера
const own = (e: { shiftKey: boolean; target: EventTarget }) =>
  e.shiftKey || (e.target instanceof Element && !!e.target.closest("input, select, textarea, button, a"));
/** Меню правой кнопки по пустому месту страницы. */
export function PlaceMenu({ children, ...rest }: Omit<Props, "area"> & { children: ReactElement }) {
  return (
    <ContextMenu
      {...rest}
      area={
        <div
          style={{ display: "contents" }}
          onContextMenu={(e) => {
            if (own(e) && "preventBaseUIHandler" in e) (e.preventBaseUIHandler as () => void)();
          }}
        >
          {children}
        </div>
      }
    />
  );
}
