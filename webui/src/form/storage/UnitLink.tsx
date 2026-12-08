import type { ReactNode } from "react";
import { useNav } from "../../core/nav/nav";

interface Props {
  uid: string;
  tab?: string;
  className?: string;
  children: ReactNode;
}
/** Переход к объекту. */
export function UnitLink({ uid, tab, className = "as-link", children }: Props) {
  const go = useNav((s) => s.go);
  return (
    <button
      type="button"
      className={className}
      data-unit={uid}
      onClick={(e) => {
        e.stopPropagation();
        go({ app: "hw", node: uid, ...(tab !== undefined && { tab }) }, { link: true });
      }}
    >
      {children}
    </button>
  );
}
