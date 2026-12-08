import { useVirtualizer } from "@tanstack/react-virtual";
import type { ReactNode } from "react";

interface Props {
  /** Что прокручивают: состояние, а не ref — строки внутри готовы раньше */
  scroll: HTMLElement | null;
  count: number;
  columns: number;
  children: (index: number, at: { "data-index": number; ref: (row: Element | null) => void }) => ReactNode;
}
/** Строки длинной таблицы: рисуем только видимые. */
export function VirtualRows({ scroll, count, columns, children }: Props) {
  const list = useVirtualizer({ count, getScrollElement: () => scroll, estimateSize: () => 36, overscan: 10 });
  const items = list.getVirtualItems();
  const gap = (height: number) =>
    height > 0 && (
      <tr style={{ height }}>
        <td colSpan={columns} style={{ padding: 0, border: 0 }} />
      </tr>
    );
  return (
    <>
      {gap(items[0]?.start ?? 0)}
      {items.map(({ index }) => children(index, { "data-index": index, ref: list.measureElement }))}
      {gap(list.getTotalSize() - (items.at(-1)?.end ?? 0))}
    </>
  );
}
