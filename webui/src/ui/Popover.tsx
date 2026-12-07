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
        <Base.Positioner sideOffset={8} align="start" style={{ zIndex: 50 }}>
          <Base.Popup className={`${className} open`} style={{ position: "static" }}>
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
