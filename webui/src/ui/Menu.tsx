import { Menu as Base } from "@base-ui/react/menu";
import type { ReactElement, ReactNode } from "react";

interface MenuItem {
  id: string;
  label: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Пункт, который делает и двойной щелчок */
  main?: boolean;
  /** Подсказка */
  hint?: string;
  /** Отмечен: пункт — выбор из нескольких */
  checked?: boolean;
  onPick: () => void;
}
/** Подзаголовок или черта между пунктами */
interface MenuGap {
  id: string;
  gap: true;
  label?: ReactNode;
}
export type MenuEntry = MenuItem | MenuGap;
interface Props {
  side?: "bottom" | "inline-end" | "top";
  /** Каким краем меню стоит по кнопке */
  align?: "start" | "end";
  /** Кнопка, которая открывает меню */
  button: ReactElement;
  /** Функция — пункты собирают, когда меню открывают */
  items: MenuEntry[] | (() => MenuEntry[]);
}
/** Меню кнопки. Стрелки, Home/End, первая буква и Esc — сами. */
export function Menu({ button, items, side = "bottom", align = "start" }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={button} />
      <MenuPopup items={items} side={side} align={align} />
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

export function MenuPopup({
  items,
  side = "bottom",
  align = "start",
  anchor,
}: Pick<Props, "items" | "side" | "align"> & { anchor?: Element | undefined }) {
  return (
    <Base.Portal>
      <Base.Positioner anchor={anchor} side={side} align={align} sideOffset={4} style={{ zIndex: 70 }}>
        <Base.Popup className="tctx open" style={{ position: "static" }}>
          <Entries items={items} />
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  );
}

function Entries({ items }: Pick<Props, "items">) {
  return (typeof items === "function" ? items() : items).map((item) => <Entry key={item.id} item={item} />);
}

function Entry({ item }: { item: MenuEntry }) {
  if ("gap" in item)
    return item.label ? <div className="tctx-head">{item.label}</div> : <Base.Separator className="tctx-sep" />;
  const { label, danger, disabled = false, main, hint, checked, onPick } = item;
  const choice = checked !== undefined && { role: "menuitemradio", "aria-checked": checked };
  return (
    <Base.Item
      className={[danger && "tctx-danger", main && "tctx-default", checked && "on"].filter(Boolean).join(" ")}
      disabled={disabled}
      title={hint}
      render={<button type="button" {...choice} />}
      nativeButton
      onClick={onPick}
    >
      {label}
    </Base.Item>
  );
}
