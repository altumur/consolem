import type { ReactNode } from "react";
import { useNav } from "../../core/nav/nav";
import { nodePlace } from "../../core/nav/usualTab";

interface Props {
  uid: string;
  tab?: string;
  className?: string;
  children: ReactNode;
}
/** Переход к объекту в том же срезе и раскладке дерева, как щелчок по пути: домен из хранилища — на «Общие», а не на «Папки». */
export function UnitLink({ uid, tab, className = "as-link", children }: Props) {
  const go = useNav((s) => s.go);
  const place = useNav((s) => s.place);
  return (
    <button
      type="button"
      className={className}
      data-unit={uid}
      onClick={(e) => {
        e.stopPropagation();
        go({ ...nodePlace(place, uid), ...(tab !== undefined && { tab }) }, { link: true });
      }}
    >
      {children}
    </button>
  );
}
