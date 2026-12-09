import type { ReactNode } from "react";
import { useNav } from "../../core/nav/nav";

interface Props {
  uid: string;
  tab?: string;
  className?: string;
  /** Открыть в том же срезе дерева */
  sameSlice?: boolean;
  children: ReactNode;
}
/** Переход к объекту. */
export function UnitLink({ uid, tab, className = "as-link", sameSlice = false, children }: Props) {
  const go = useNav((s) => s.go);
  const { slice, group } = useNav((s) => s.place);
  const view = sameSlice ? { ...(slice && { slice }), ...(group && { group }) } : {};
  return (
    <button
      type="button"
      className={className}
      data-unit={uid}
      onClick={(e) => {
        e.stopPropagation();
        go({ app: "hw", ...view, node: uid, ...(tab !== undefined && { tab }) }, { link: true });
      }}
    >
      {children}
    </button>
  );
}
