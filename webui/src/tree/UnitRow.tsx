import type { ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { nodePlace } from "../core/nav/usualTab";
import { Icon } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";

interface Props {
  unit: Unit;
  /** Значок, если он не по виду объекта */
  icon?: string;
  /** Вместо имени */
  title?: ReactNode;
  sub?: ReactNode;
  /** До перехода к объекту */
  onOpen?: () => void;
  children?: ReactNode;
}
/** Строка списка: объект, щелчок открывает его. */
export function UnitRow({ unit, icon: code, title, sub, onOpen, children }: Props) {
  const { kinds } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const look = code ?? kinds.get(unit.kind)?.icon ?? unit.kind;
  const icon = kindIcon(look);
  const open = () => {
    onOpen?.();
    go(nodePlace(place, unit.uid), { link: true });
  };
  return (
    <div
      className="it"
      data-unit={unit.uid}
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) open();
      }}
    >
      <span>
        <span className={`ici ici-${look}`}>{icon ? <Icon name={icon} /> : "•"}</span>
      </span>
      <span>
        {title ?? unit.name}
        {sub && <small>{sub}</small>}
      </span>
      {children}
    </div>
  );
}
