import { useVirtualizer } from "@tanstack/react-virtual";
import { useStore } from "zustand";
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
import { useQueryClient } from "@tanstack/react-query";
import { editUnit } from "../core/draft/drafts";
import { canRename } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { busyOf, queue } from "../core/ops/queue";
import { groupPlace } from "../core/units/group";
import { unitQuery } from "../core/units/queries";
import { ContextMenu } from "../ui/ContextMenu";
import { MenuAt } from "../ui/Menu";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import { nodePlace } from "../core/nav/usualTab";
import { useDomains } from "../core/domain/domain";
import { useWatch } from "../core/units/Live";
import { Favorites } from "./Favorites";
import { useStar } from "./useStar";
import { chooseKind, useKindChoice } from "./detectors/kindChoice";
import { kindOfRow, kindRowId } from "./detectors/kindRows";
import { useCutPaste } from "./cutPaste";
import { useRowMenu } from "./rowMenu";
import { SelectionBar } from "./SelectionBar";
import type { MoreRow, NodeRow, Row } from "./rows";
import { clearSelection, selection, useSelection } from "./selection";
import { FoundBar, FoundEnd } from "./FoundBar";
import { useSliceCounts } from "./useSliceCounts";
import { TreeHead } from "./TreeHead";
import { TreeRow, type Part } from "./TreeRow";
import { openTask, renameInTree, tasks, useTasks } from "./unitTasks";
import { setOpen, treeState } from "./treeState";
import { useEmptyMenu } from "./useEmptyMenu";
import { useFound } from "./useFound";
import { useReveal } from "./useReveal";
import { useTreeMarks } from "./useTreeMarks";
import { useTreeRows, useTreeView } from "./useTree";

const ROW = 32;

/** Дерево объектов: рисует только видимые строки. */
export function Tree({ note }: { note?: ReactNode }) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const tree = useTreeView();
  const empty = useEmptyMenu(tree.slice);
  const { view } = tree;
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const star = useStar();
  const reveal = useReveal(tree);
  const whole = useTreeRows(tree, reveal.pinned);
  const found = useFound(tree);
  const rows: Row[] = found?.rows ?? whole.rows;
  const { more, branches, shape } = whole;
  // Без открытого объекта открыт первый; в списке найденного — никакой
  const first = rows[0]?.type === "node" && rows[0].path === undefined ? rows[0] : null;
  const selected = place.node ?? first?.node.id ?? null;
  const kindChoice = useKindChoice();
  const domains = useDomains().data;
  const picked = useStore(treeState, (s) => s.picked);
  // Объект бывает в дереве не раз: подсвечена строка, по которой щёлкнули
  const current = useMemo(() => {
    const nodes = rows.filter((r) => r.type === "node");
    const own = nodes.filter((r) => r.node.id === selected);
    const ofKind = `/${kindRowId(kindChoice)}`;
    return own.find((r) => r.key === picked) ?? own[0] ?? nodes.find((r) => r.key === ofKind) ?? null;
  }, [rows, selected, picked, kindChoice]);
  const marked = useSelection((s) => s.ids);
  const checking = useSelection((s) => s.checking);
  const sliceCount = useSliceCounts(tree.slice, tree.group)(tree.slice).text;
  const total = sliceCount.startsWith("≈") ? "" : sliceCount;
  const { marks, check, toggle, range, all } = useTreeMarks(rows, shape, found);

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
  /** Переход, после которого человек сам взялся за дерево: дальше его не двигаем */
  const [taken, setTaken] = useState(-1);
  const take = () => {
    setTaken(reveal.wish);
  };
  const following = at >= 0 && taken !== reveal.wish;
  // Переход: строка открытого объекта — в окне. Ветки выше дочитываются и сдвигают её, поэтому не один раз
  useEffect(() => {
    if (!following) return;
    const first = scrolled.current !== reveal.wish;
    scrolled.current = reveal.wish;
    list.scrollToIndex(at, { align: first && reveal.wish ? "center" : "auto" });
  }, [at, following, reveal.wish, list]);

  // Пришли по ссылке или «Назад», а строки объекта не видно: раскрыть путь к ней
  const showHidden = useEffectEvent((id: string) => {
    if (!found && !rows.some((r) => r.type === "node" && r.node.id === id)) void reveal.show(id);
  });
  const { node } = place;
  useEffect(() => {
    if (node) showHidden(node);
  }, [node]);
  // Отбор сняли: открытый объект снова на виду, где бы он ни стоял
  const narrowed = found !== null;
  const keepInView = useEffectEvent((id: string) => {
    if (rows.some((r) => r.type === "node" && r.node.id === id)) treeState.setState((s) => ({ wish: s.wish + 1 }));
    else void reveal.show(id);
  });
  const wasNarrowed = useRef(narrowed);
  useEffect(() => {
    if (wasNarrowed.current && !narrowed && node) keepInView(node);
    wasNarrowed.current = narrowed;
  }, [narrowed, node]);

  const watched = useMemo(() => {
    const open = rows.flatMap((r) =>
      r.type === "node" && r.open && kindOfRow(r.node.id) === undefined ? [r.node.id] : [],
    );
    return selected && !groupPlace(selected) ? [selected, ...open] : open;
  }, [rows, selected]);
  useWatch(watched);

  const pick = useCallback(
    (row: NodeRow) => {
      treeState.setState({ picked: row.key });
      const kind = kindOfRow(row.node.id);
      if (kind !== undefined) {
        chooseKind(kind);
        go(domains?.[0] ? nodePlace(place, domains[0].uid) : { ...place, app: "hw" });
        return;
      }
      if (!selection.getState().checking) clearSelection();
      go(nodePlace(place.app === "hw" ? place : { app: "hw" }, row.node.id));
    },
    [go, place, domains],
  );
  const [menuAt, setMenuAt] = useState<{ row: NodeRow; anchor: Element } | null>(null);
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
      else if (part === "star") star({ id: row.node.id, name: row.node.name, slice: tree.slice });
      else if (part === "menu") setMenuAt({ row, anchor: e.currentTarget });
      else if (part === "check") void check(row);
      else if (e.shiftKey) range(row, current?.key ?? null);
      else if (e.ctrlKey || e.metaKey) toggle(row);
      else if (checking) void check(row);
      else if (row.key === current?.key && row.expandable) flip(row);
      else if (!row.node.group || groupPlace(row.node.id) || kindOfRow(row.node.id) !== undefined) pick(row);
      else flip(row);
    },
    [flip, pick, check, toggle, range, checking, current, tree.slice, star],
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
  const renaming = useTasks((s) => s.renaming);
  const [menuRow, setMenuRow] = useState<NodeRow | null>(null);
  const clip = useCutPaste();
  const readUnit = (uid: string) => client.query(unitQuery(uid));
  const menu = useRowMenu();
  // Меню карточки сворачивает строки дерева и правит имя в них же
  useEffect(() => {
    const act = (row: Row, open: boolean) => {
      if (row.type !== "node") return;
      if (fold) fold(row.key, open);
      else setOpen(view, [row.node.id], open);
    };
    tasks.setState({ rows, fold: act });
  }, [rows, fold, view]);
  useEffect(() => {
    if (renaming) showHidden(renaming.id);
  }, [renaming]);
  const onRename = (uid: string, field: "name" | "short") => (value: string | null) => {
    renameInTree(null);
    scroll.current?.focus();
    if (value === null) return;
    void readUnit(uid).then((unit) => editUnit(unit, field === "name" ? ["name"] : ["properties", "short"], value));
  };
  function move(to: number) {
    const row = rows[to];
    if (row?.type !== "node") return;
    pick(row);
    list.scrollToIndex(to);
  }
  function onKey(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && current) {
      if (e.code === "KeyX" && clip.movable(current.node.kind)) clip.cut(marked.size ? [...marked] : [current.node.id]);
      else if (e.code === "KeyV" && clip.ids.length && clip.target(current.node)) clip.paste(current.node.id);
      else return;
      e.preventDefault();
      return;
    }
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
    } else if (e.key === "Delete" && current && !current.node.group)
      openTask({ do: "remove", ids: marked.size ? [...marked] : [current.node.id] });
    else if (
      e.key === "F2" &&
      current &&
      !busyOf(queue.getState().job).has(current.node.id) &&
      canRename(system, { kind: current.node.kind })
    )
      renameInTree({ id: current.node.id, field: "name" });
    else if (e.key === "Escape" && (checking || marked.size || clip.ids.length)) {
      clearSelection();
      clip.cut([]);
    } else return;
    e.preventDefault();
  }

  const renamed = !renaming
    ? null
    : current?.node.id === renaming.id
      ? current
      : rows.find((r) => r.type === "node" && r.node.id === renaming.id);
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
      <ContextMenu
        items={menuRow ? menu(menuRow) : empty}
        area={
          <div
            className={checking || marked.size > 1 ? "tree selmode" : "tree"}
            id="tree"
            ref={scroll}
            role="tree"
            aria-label={t("tree.title")}
            aria-busy={!loaded}
            aria-multiselectable="true"
            tabIndex={0}
            {...(current && { "aria-activedescendant": rowId(current.key) })}
            onWheel={take}
            onPointerDown={take}
            onKeyDown={(e) => {
              take();
              onKey(e);
            }}
            onContextMenu={(e) => {
              const id = e.target instanceof Element ? e.target.closest("[role=treeitem]")?.id : undefined;
              setMenuRow(rows.find((r): r is NodeRow => r.type === "node" && rowId(r.key) === id) ?? null);
            }}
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
                      mark={marks.get(row.key) ?? "off"}
                      onPart={onPart}
                      onMore={onMore}
                      strong={
                        row.level === 0 &&
                        ((row.type === "node" && row.path !== undefined) ||
                          tree.slice === "arch" ||
                          tree.slice === "det")
                      }
                      held={row.type === "more" && following && index < at}
                      renaming={row === renamed && renaming ? renaming.field : null}
                      onRename={row === renamed && renaming ? onRename(renaming.id, renaming.field) : undefined}
                    />
                  ) : null;
                })}
              </div>
            </div>
            {found && <FoundEnd found={found} />}
          </div>
        }
      />
      {menuAt && <MenuAt anchor={menuAt.anchor} items={menu(menuAt.row)} onClose={() => setMenuAt(null)} />}
      <Favorites />
      <SelectionBar total={found ? "" : total} onAll={all} />
    </aside>
  );
}

const rowId = (key: string) => `row${key}`;
