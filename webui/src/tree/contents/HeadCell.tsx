import { useState, type CSSProperties } from "react";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";

const MIN = 40;
const STEP = 16;

interface Props {
  label: string;
  /** null — сортировка по другому столбцу */
  sort: "up" | "down" | null;
  width: number | undefined;
  className?: string;
  onSort: () => void;
  onWidth: (width: number) => void;
}
/** Заголовок столбца: щелчок сортирует, край меняет ширину. */
export function HeadCell({ label, sort, width, className = "", onSort, onWidth }: Props) {
  const t = useT();
  const [drag, setDrag] = useState<{ x: number; width: number } | null>(null);
  const toEnd = (el: Element) => (getComputedStyle(el).direction === "rtl" ? -1 : 1);
  const now = (el: Element) => el.parentElement?.getBoundingClientRect().width ?? MIN;
  const put = (w: number) => onWidth(Math.max(MIN, Math.round(w)));
  const style: CSSProperties | undefined = width === undefined ? undefined : { width };
  return (
    <th
      className={`lan-th ${sort ? "on" : ""} ${className}`}
      style={style}
      aria-sort={sort ? (sort === "up" ? "ascending" : "descending") : undefined}
    >
      <span
        className="gtbl-th-txt"
        role="button"
        tabIndex={0}
        onClick={onSort}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSort();
        }}
      >
        {label}
        {sort && <Icon name={sort === "up" ? "arrow-up" : "arrow-down"} size={12} />}
      </span>
      <span
        className={drag ? "gtbl-col-resize on" : "gtbl-col-resize"}
        role="separator"
        aria-orientation="vertical"
        aria-label={t("contents.colWidth", { name: label })}
        tabIndex={0}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag({ x: e.clientX, width: now(e.currentTarget) });
        }}
        onPointerMove={(e) => {
          if (drag) put(drag.width + (e.clientX - drag.x) * toEnd(e.currentTarget));
        }}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          const by = e.key === "ArrowRight" ? STEP : e.key === "ArrowLeft" ? -STEP : 0;
          if (!by) return;
          e.preventDefault();
          put(now(e.currentTarget) + by * toEnd(e.currentTarget));
        }}
      />
    </th>
  );
}
