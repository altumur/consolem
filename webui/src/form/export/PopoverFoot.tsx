import type { ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { PopoverClose } from "../../ui/Popover";

/** Низ панели выбора: «Готово» закрывает её. */
export function PopoverFoot({ children }: { children?: ReactNode }) {
  const t = useT();
  return (
    <div className="exp-pop-foot">
      {children}
      <span className="tfoot-gap" />
      <PopoverClose
        button={
          <Button small primary>
            {t("exp.pickDone")}
          </Button>
        }
      />
    </div>
  );
}
