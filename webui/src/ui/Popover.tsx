import { Popover as Base } from "@base-ui/react/popover";
import type { ReactElement, ReactNode } from "react";

interface Props {
  button: ReactElement;
  className: string;
  children: ReactNode;
}
/** Панель у кнопки. Esc и щелчок мимо закрывают её. */
export function Popover({ button, className, children }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={button} />
      <Base.Portal>
        <Base.Positioner sideOffset={8} align="start" style={{ zIndex: 60 }}>
          <Base.Popup className={`${className} open`} style={{ position: "static" }}>
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

/** Панель у места без своей кнопки: у ячейки таблицы. */
export function PopoverAt({
  anchor,
  className,
  onClose,
  children,
}: Omit<Props, "button"> & { anchor: Pick<Element, "getBoundingClientRect">; onClose: () => void }) {
  return (
    <Base.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Base.Portal>
        <Base.Positioner anchor={anchor} sideOffset={4} align="start" style={{ zIndex: 60 }}>
          <Base.Popup className={`${className} open`} style={{ position: "static" }}>
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
