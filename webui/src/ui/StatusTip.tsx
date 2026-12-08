import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";

interface Props {
  /** Значок, у которого стоит подсказка */
  mark: ReactElement;
  icon?: ReactNode;
  title: string;
  /** Что это значит */
  what: string;
  /** Что делать */
  fix?: string;
}
const PAUSE = 250;

/** Окошко у значка состояния: что случилось и что делать. */
export function StatusTip({ mark, icon, title, what, fix }: Props) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger delay={PAUSE} closeDelay={200} render={mark} />
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} side="bottom" collisionPadding={8} style={{ zIndex: 60 }}>
          <Tooltip.Popup className="st-tip open" role="tooltip" style={{ position: "static" }}>
            <div className="st-tip-h">
              {icon}
              <b>{title}</b>
            </div>
            <div>{what}</div>
            {fix && <div className="st-tip-fix">{fix}</div>}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
