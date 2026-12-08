import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import type { Widths } from "./useWidths";

const STEP = 8;
const BIG_STEP = 32;

interface Props {
  column: string;
  label: string;
  /** null — сортировка по другому столбцу */
  sort: "up" | "down" | null;
  widths: Widths;
  className?: string;
  onSort: () => void;
}
/** Заголовок столбца: щелчок сортирует, край меняет ширину. */
export function HeadCell({ column, label, sort, widths, className = "", onSort }: Props) {
  const t = useT();
  const [drag, setDrag] = useState<{ x: number; width: number } | null>(null);
  const toEnd = (el: Element) => (getComputedStyle(el).direction === "rtl" ? -1 : 1);
  const now = (el: Element) => widths.of(column) ?? el.parentElement?.getBoundingClientRect().width ?? 0;
  const width = widths.of(column);
  return (
    <th
      className={["lan-th", sort && "on", className].filter(Boolean).join(" ")}
      style={width === undefined ? undefined : { width }}
      aria-sort={sort ? (sort === "up" ? "ascending" : "descending") : undefined}
      onClick={onSort}
    >
      <span
        className="gtbl-th-txt"
        role="button"
        tabIndex={0}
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
        aria-valuenow={width}
        tabIndex={0}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={() => widths.fit(column)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag({ x: e.clientX, width: now(e.currentTarget) });
        }}
        onPointerMove={(e) => {
          if (drag && e.clientX !== drag.x)
            widths.put(column, drag.width + (e.clientX - drag.x) * toEnd(e.currentTarget));
        }}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (by)
            widths.put(column, now(e.currentTarget) + by * toEnd(e.currentTarget) * (e.shiftKey ? BIG_STEP : STEP));
          else if (e.key === "Enter") widths.fit(column);
          else if ((e.key === "Home" || e.key === "Escape") && widths.own) widths.reset();
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      />
    </th>
  );
}
