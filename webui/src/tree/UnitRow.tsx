import type { ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { Icon } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";

interface Props {
  unit: Unit;
  /** Значок, если он не по виду объекта */
  icon?: string;
  sub?: ReactNode;
  children?: ReactNode;
}
/** Строка списка: объект, щелчок открывает его. */
export function UnitRow({ unit, icon: code, sub, children }: Props) {
  const { kinds } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const look = code ?? kinds.get(unit.kind)?.icon ?? unit.kind;
  const icon = kindIcon(look);
  const open = () => go({ ...place, app: "hw", node: unit.uid, tab: "gen" }, { link: true });
  return (
    <div
      className="it"
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) open();
      }}
    >
      <span>
        {icon && (
          <span className={`ici ici-${look}`}>
            <Icon name={icon} />
          </span>
        )}
      </span>
      <span>
        {unit.name}
        {sub && <small>{sub}</small>}
      </span>
      {children}
    </div>
  );
}
