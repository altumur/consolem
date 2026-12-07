import { Menu as Base } from "@base-ui/react/menu";
import type { ReactElement, ReactNode } from "react";

export interface MenuItem {
  id: string;
  label: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Отмечен: пункт — выбор из нескольких */
  checked?: boolean;
  onPick: () => void;
}
/** Подзаголовок или черта между пунктами */
export interface MenuGap {
  id: string;
  gap: true;
  label?: ReactNode;
}
export type MenuEntry = MenuItem | MenuGap;
interface Props {
  side?: "bottom" | "inline-end" | "top";
  /** Кнопка, которая открывает меню */
  button: ReactElement;
  items: MenuEntry[];
}
/** Меню кнопки. Стрелки, Home/End, первая буква и Esc — сами. */
export function Menu({ button, items, side = "bottom" }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={button} />
      <MenuPopup items={items} side={side} />
    </Base.Root>
  );
}

/** Меню у места без своей кнопки: у ячейки таблицы. */
export function MenuAt({ anchor, items, onClose }: { anchor: Element; items: MenuEntry[]; onClose: () => void }) {
  return (
    <Base.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <MenuPopup items={items} anchor={anchor} />
    </Base.Root>
  );
}

export function MenuPopup({ items, side = "bottom", anchor }: Pick<Props, "items" | "side"> & { anchor?: Element }) {
  return (
    <Base.Portal>
      <Base.Positioner anchor={anchor} side={side} align="start" sideOffset={4} style={{ zIndex: 70 }}>
        <Base.Popup className="tctx open" style={{ position: "static" }}>
          {items.map((item) => (
            <Entry key={item.id} item={item} />
          ))}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  );
}

function Entry({ item }: { item: MenuEntry }) {
  if ("gap" in item)
    return item.label ? <div className="tctx-head">{item.label}</div> : <Base.Separator className="tctx-sep" />;
  const { label, danger, disabled = false, checked, onPick } = item;
  const choice = checked !== undefined && { role: "menuitemradio", "aria-checked": checked };
  return (
    <Base.Item
      className={[danger && "tctx-danger", checked && "on"].filter(Boolean).join(" ")}
      disabled={disabled}
      render={<button type="button" {...choice} />}
      nativeButton
      onClick={onPick}
    >
      {label}
    </Base.Item>
  );
}
