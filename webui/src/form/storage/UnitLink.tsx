import type { ReactNode } from "react";
import { useNav } from "../../core/nav/nav";

/** Переход к объекту. */
export function UnitLink({ uid, tab, children }: { uid: string; tab?: string; children: ReactNode }) {
  const go = useNav((s) => s.go);
  return (
    <button
      type="button"
      className="as-link"
      onClick={(e) => {
        e.stopPropagation();
        go({ app: "hw", node: uid, ...(tab !== undefined && { tab }) }, { link: true });
      }}
    >
      {children}
    </button>
  );
}
