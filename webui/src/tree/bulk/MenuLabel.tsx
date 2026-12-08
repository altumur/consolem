import type { ReactNode } from "react";
import { Icon, type IconName } from "../../ui/Icon";

const CLASSES: Partial<Record<IconName, string>> = { star: "tctx-ic tctx-star", plus: "tctx-ic tctx-plus" };

/** Подпись пункта меню с местом под значок. */
export const MenuLabel = ({ icon, children }: { icon?: IconName | undefined; children: ReactNode }) => (
  <>
    <span className={(icon && CLASSES[icon]) ?? "tctx-ic"} aria-hidden="true">
      {icon && <Icon name={icon} />}
    </span>
    <span className="tctx-lbl">{children}</span>
  </>
);
