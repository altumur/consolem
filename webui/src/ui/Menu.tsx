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
interface Props {
  /** Кнопка, которая открывает меню */
  button: ReactElement;
  items: MenuItem[];
}
/** Меню кнопки. Стрелки, Home/End, первая буква и Esc — сами. */
export function Menu({ button, items }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={button} />
      <MenuPopup items={items} />
    </Base.Root>
  );
}

export function MenuPopup({ items }: { items: MenuItem[] }) {
  return (
    <Base.Portal>
      <Base.Positioner sideOffset={4} style={{ zIndex: 70 }}>
        <Base.Popup className="tctx open" style={{ position: "static" }}>
          {items.map(({ id, label, danger, disabled = false, onPick }) => (
            <Base.Item
              key={id}
              className={danger ? "danger" : ""}
              disabled={disabled}
              render={<button type="button" />}
              nativeButton
              onClick={onPick}
            >
              {label}
            </Base.Item>
          ))}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  );
}
