import { Menu as Base } from "@base-ui/react/menu";
import type { ReactElement, ReactNode } from "react";

interface MenuItem {
  id: string;
  label: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Главный пункт */
  main?: boolean;
  /** Отмечен: пункт — выбор из нескольких */
  checked?: boolean;
  /** Подсказка */
  title?: string | undefined;
  onPick: () => void;
}
/** Подзаголовок или черта между пунктами */
interface MenuGap {
  id: string;
  gap: true;
  label?: ReactNode;
}
export type MenuEntry = MenuItem | MenuGap;

// Два вида меню: у строки дерева и широкое, с пояснениями под пунктами
const LOOKS = {
  tree: { popup: "tctx open", head: "tctx-head", gap: "tctx-sep", item: "", danger: "tctx-danger" },
  wide: { popup: "acc-menu", head: "acc-mi-h", gap: "acc-sep", item: "mi", danger: "danger" },
};
interface Props {
  side?: "bottom" | "inline-end" | "top";
  look?: keyof typeof LOOKS;
  /** Кнопка, которая открывает меню */
  button: ReactElement;
  items: MenuEntry[];
}
/** Меню кнопки. Стрелки, Home/End, первая буква и Esc — сами. */
export function Menu({ button, ...rest }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={button} />
      <MenuPopup {...rest} />
    </Base.Root>
  );
}

/** Меню у места без своей кнопки: у ячейки таблицы. */
export function MenuAt({ onClose, ...rest }: Omit<Props, "button"> & { anchor: Element; onClose: () => void }) {
  return (
    <Base.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <MenuPopup {...rest} />
    </Base.Root>
  );
}

export function MenuPopup({
  items,
  side = "bottom",
  look = "tree",
  gap = 4,
  anchor,
}: Omit<Props, "button"> & { anchor?: Element; gap?: number }) {
  return (
    <Base.Portal>
      <Base.Positioner
        anchor={anchor}
        side={side}
        align="start"
        sideOffset={gap}
        collisionPadding={8}
        collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
        style={{ zIndex: 70 }}
      >
        <Base.Popup className={LOOKS[look].popup} style={{ position: "static" }}>
          {items.map((item) => (
            <Entry key={item.id} item={item} look={look} />
          ))}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  );
}

function Entry({ item, look }: { item: MenuEntry; look: keyof typeof LOOKS }) {
  const css = LOOKS[look];
  if ("gap" in item)
    return item.label ? <div className={css.head}>{item.label}</div> : <Base.Separator className={css.gap} />;
  const { label, danger, disabled = false, main, checked, title, onPick } = item;
  const choice = checked !== undefined && { role: "menuitemradio", "aria-checked": checked };
  return (
    <Base.Item
      className={[css.item, danger && css.danger, main && "tctx-default", checked && "on"].filter(Boolean).join(" ")}
      disabled={disabled}
      render={<button type="button" disabled={disabled} {...choice} />}
      nativeButton
      // Недоступный пункт держит фокус, поэтому :disabled у него нет
      {...(disabled && { style: { opacity: 0.45, color: "var(--one-fg-disabled)" } })}
      title={title}
      onClick={onPick}
    >
      {label}
    </Base.Item>
  );
}
