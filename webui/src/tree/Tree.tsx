import { useVirtualizer } from "@tanstack/react-virtual";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import { useWatch } from "../core/units/Live";
import type { MoreRow, NodeRow, Row } from "./rows";
import { check, clearSelection, selectRange, toggle, useSelection } from "./selection";
import { FoundBar, FoundEnd } from "./FoundBar";
import { TreeHead } from "./TreeHead";
import { TreeRow, type Part } from "./TreeRow";
import { setOpen } from "./treeState";
import { useFound } from "./useFound";
import { useReveal } from "./useReveal";
import { useTreeRows, useTreeView } from "./useTree";

const ROW = 32;

/** Дерево объектов: рисует только видимые строки. */
export function Tree({ note }: { note?: ReactNode }) {
  const t = useT();
  const tree = useTreeView();
  const { view } = tree;
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const reveal = useReveal(tree);
  const whole = useTreeRows(tree, reveal.pinned);
  const found = useFound(tree);
  const rows: Row[] = found?.rows ?? whole.rows;
  const { more, branches } = whole;
  // Без открытого объекта открыт первый
  const first = rows[0]?.type === "node" ? rows[0] : null;
  const selected = place.node ?? first?.node.id ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  // Объект бывает в дереве не раз: подсвечена строка, по которой щёлкнули
  const current = useMemo(() => {
    const own = rows.filter((r): r is NodeRow => r.type === "node" && r.node.id === selected);
    return own.find((r) => r.key === picked) ?? own[0] ?? null;
  }, [rows, selected, picked]);
  const marked = useSelection((s) => s.ids);

  const scroll = useRef<HTMLDivElement>(null);
  const list = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroll.current,
    estimateSize: () => ROW,
    getItemKey: (i) => rows[i]?.key ?? i,
    overscan: 12,
  });
  const items = list.getVirtualItems();

  const at = current ? rows.indexOf(current) : -1;
  const scrolled = useRef(-1);
  // Переход: строка открытого объекта — в окне, один раз
  useEffect(() => {
    if (at < 0 || scrolled.current === reveal.wish) return;
    scrolled.current = reveal.wish;
    list.scrollToIndex(at, { align: reveal.wish ? "center" : "auto" });
  }, [at, reveal.wish, list]);

  // Пришли по ссылке или «Назад», а строки объекта не видно: раскрыть путь к ней
  const showHidden = useEffectEvent((id: string) => {
    if (!found && !rows.some((r) => r.type === "node" && r.node.id === id)) void reveal.show(id);
  });
  const { node } = place;
  useEffect(() => {
    if (node) showHidden(node);
  }, [node]);

  const watched = useMemo(() => {
    const open = rows.flatMap((r) => (r.type === "node" && r.open ? [r.node.id] : []));
    return selected ? [selected, ...open] : open;
  }, [rows, selected]);
  useWatch(watched);

  const pick = useCallback(
    (row: NodeRow) => {
      setPicked(row.key);
      clearSelection();
      go({ ...(place.app === "hw" ? keepView(place) : {}), app: "hw", node: row.node.id });
    },
    [go, place],
  );
  const fold = found?.fold;
  const flip = useCallback(
    (row: NodeRow) => {
      if (fold) fold(row.key, !row.open);
      else setOpen(view, [row.node.id], !row.open);
    },
    [view, fold],
  );
  const onPart = useCallback(
    (row: NodeRow, part: Part, e: MouseEvent) => {
      if (part === "toggle") flip(row);
      else if (part === "check") check(rows, row);
      else if (e.shiftKey) selectRange(rows, row, current?.key ?? null);
      else if (e.ctrlKey || e.metaKey) toggle(row);
      else if (row.key === current?.key && row.expandable) flip(row);
      else if (!row.node.group) pick(row);
      else flip(row);
    },
    [flip, pick, rows, current],
  );
  const onMore = useCallback(
    (row: MoreRow) => {
      more(row.ref);
    },
    [more],
  );

  const show = useCallback(
    (row: NodeRow) => {
      list.scrollToIndex(rows.indexOf(row), { align: "center" });
    },
    [list, rows],
  );
  function move(to: number) {
    const row = rows[to];
    if (row?.type !== "node") return;
    pick(row);
    list.scrollToIndex(to);
  }
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = (from: number, by: 1 | -1) => {
      let i = from + by;
      while (rows[i] && rows[i]?.type !== "node") i += by;
      move(i);
    };
    if (e.key === "ArrowDown") step(at, 1);
    else if (e.key === "ArrowUp") step(at, -1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") step(rows.length, -1);
    else if (e.key === "ArrowRight" && current) {
      if (current.expandable && !current.open) flip(current);
      else if (current.open) step(at, 1);
    } else if (e.key === "ArrowLeft" && current) {
      if (current.open) flip(current);
      else move(rows.findIndex((r) => r.key === current.parentKey));
    } else return;
    e.preventDefault();
  }

  const loaded = branches.size > 0;
  return (
    <aside id="aside" aria-label={t("tree.title")}>
      <TreeHead
        tree={tree}
        onCollapse={() => {
          list.scrollToOffset(0);
        }}
        onReveal={
          selected
            ? () => {
                void reveal.show(selected);
              }
            : null
        }
      />
      {note}
      {found && <FoundBar found={found} current={current?.node.id ?? null} onStep={pick} onShow={show} />}
      <div
        className={marked.size ? "tree selmode" : "tree"}
        id="tree"
        ref={scroll}
        role="tree"
        aria-label={t("tree.title")}
        aria-busy={!loaded}
        aria-multiselectable="true"
        tabIndex={0}
        {...(current && { "aria-activedescendant": rowId(current.key) })}
        onKeyDown={onKey}
      >
        <div style={{ height: list.getTotalSize() }} role="presentation">
          <div style={{ transform: `translateY(${items[0]?.start ?? 0}px)` }} role="presentation">
            {items.map(({ index, key }) => {
              const row = rows[index];
              return row ? (
                <TreeRow
                  key={key}
                  row={row}
                  id={rowId(row.key)}
                  current={row === current}
                  marked={row.type === "node" && marked.has(row.node.id)}
                  onPart={onPart}
                  onMore={onMore}
                />
              ) : null;
            })}
          </div>
        </div>
        {found && <FoundEnd found={found} />}
      </div>
    </aside>
  );
}

const rowId = (key: string) => `row${key}`;
function keepView({ slice, group, tab }: { slice?: string; group?: string; tab?: string }) {
  return { ...(slice && { slice }), ...(group && { group }), ...(tab && { tab }) };
}
