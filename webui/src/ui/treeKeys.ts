import type { KeyboardEvent } from "react";

interface Row {
  /** Раскрыта ли строка; нет — раскрывать нечего */
  open: boolean | undefined;
  run: () => void;
  fold: () => void;
}
/** Клавиши строки дерева: стрелки — по строкам и по раскрытию, Home и End — к краям. */
export function treeKeys(e: KeyboardEvent<HTMLElement>, { open, run, fold }: Row) {
  const row = e.currentTarget;
  if (e.target !== row) return;
  const rows = [...(row.closest("[role=tree]")?.querySelectorAll<HTMLElement>("[role=treeitem]") ?? [])];
  const at = rows.indexOf(row);
  const level = (x: Element) => Number(x.getAttribute("aria-level"));
  const go = (i: number) => rows[i]?.focus();
  const parent = () => rows.findLastIndex((x, i) => i < at && level(x) < level(row));
  const act: Record<string, () => void> = {
    ArrowDown: () => go(at + 1),
    ArrowUp: () => go(at - 1),
    Home: () => go(0),
    End: () => go(rows.length - 1),
    ArrowRight: () => (open === false ? fold() : open ? go(at + 1) : undefined),
    ArrowLeft: () => (open ? fold() : go(parent())),
    " ": run,
    Enter: run,
  };
  const found = act[e.key];
  if (!found) return;
  e.preventDefault();
  found();
}
