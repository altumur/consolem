import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { getTreePaths } from "../core/api/gen/contract";
import { useProblemText } from "../core/i18n/useProblemText";
import { useSystem } from "../core/kinds/SystemProvider";
import { nav } from "../core/nav/nav";
import { toast } from "../ui/toasts";
import { pickable, readInside, rowMark } from "./inside";
import type { NodeRow, Row, TreeShape } from "./rows";
import { canPick, markOf, rowsBetween, type Mark } from "./marks";
import { selection, useMark, useSelection } from "./selection";
import type { useFound } from "./useFound";

/** Отметки строк дерева. */
export function useTreeMarks(rows: readonly Row[], shape: TreeShape, found: ReturnType<typeof useFound>) {
  const mark = useMark();
  const problemText = useProblemText();
  const { selectMax } = useSystem().limits;
  const ids = useSelection((s) => s.ids);
  const inside = useSelection((s) => s.inside);
  const checking = useSelection((s) => s.checking);
  // Один объект без галочек — просто открыт
  const shown = checking ? ids.size > 0 : ids.size > 1;
  const above = useAbove(shape.root.layout, shown ? ids : NOTHING);
  const here = () => ({ shownAt: nav.getState().place });

  const marks = useMemo(() => {
    const out = new Map<string, Mark>();
    if (shown)
      for (const row of rows) if (row.type === "node") out.set(row.key, rowMark(rows, row, shape, ids, inside, above));
    return out;
  }, [rows, shape, ids, inside, above, shown]);

  /** Галочка: устройство само, у папки, сервера и группы — содержимое. */
  const check = async (row: NodeRow) => {
    const { id } = row.node;
    const now = selection.getState();
    if (!shape.holds(row.node)) {
      nav.getState().go({ ...nav.getState().place, node: id });
      mark([id], !now.ids.has(id), { anchor: row.key, checking: true, ...here() });
      return;
    }
    try {
      const own = found
        ? pickable(rows, row, shape)
        : (now.inside.get(id) ?? (await readInside(shape, row.node, row.sections ?? [], selectMax)));
      const known = new Map(selection.getState().inside).set(id, own);
      const full = markOf(own, selection.getState().ids) === "on";
      mark(own, !full, { anchor: row.key, checking: true, inside: known, ...here() });
    } catch (e) {
      toast(problemText(e));
    }
  };
  return {
    marks,
    check,
    /** Ctrl+щелчок: сам объект */
    toggle: (row: NodeRow) => {
      if (!canPick(row)) return;
      const { id } = row.node;
      const now = selection.getState().ids;
      const { node } = nav.getState().place;
      const opened = rows.find((r) => r.type === "node" && r.node.id === node);
      // Открытое устройство — первое в выборке; папка и сервер — место, откуда начали
      const first = opened && canPick(opened) && !shape.holds(opened.node) ? [opened.node.id] : [];
      const on = !now.has(id);
      const uids = on && !now.size ? [...first, id] : [id];
      nav.getState().go({ ...nav.getState().place, node: id });
      mark(uids, on, { anchor: row.key, checking: checking || new Set([...now, ...uids]).size > 1, ...here() });
    },
    range: (row: NodeRow, current: string | null) => {
      const anchor = selection.getState().anchor ?? current ?? row.key;
      const picked = rowsBetween(rows, anchor, row).map((r) => r.node.id);
      mark(picked, true, { fresh: true, anchor, checking: picked.length > 1, ...here() });
    },
    /** Всё в дереве; идёт поиск — всё найденное. */
    all: async () => {
      try {
        mark(
          found ? await readFound(found, selectMax) : await readInside(shape, null, [{ ref: shape.root }], selectMax),
          true,
          here(),
        );
      } catch (e) {
        toast(problemText(e));
      }
    },
  };
}

const NOTHING: ReadonlySet<string> = new Set();
/** Узлы раскладки, под которыми стоят объекты. */
function useAbove(layout: string, ids: ReadonlySet<string>): ReadonlySet<string> {
  const { can, limits } = useSystem();
  const uids = [...ids];
  const { data } = useQuery({
    queryKey: ["path", "above", layout, uids],
    enabled: uids.length > 0 && can("getTreePaths"),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const parts = Array.from({ length: Math.ceil(uids.length / limits.idsMax) }, (_, i) =>
        uids.slice(i * limits.idsMax, (i + 1) * limits.idsMax),
      );
      const pages = await Promise.all(parts.map((part) => getTreePaths({ layout, ids: part.join(",") })));
      return new Set(
        pages.flatMap((p) =>
          p.items.flatMap(({ chains }) => chains.flatMap((chain) => chain.slice(0, -1).map((s) => s.id))),
        ),
      );
    },
  });
  return ids.size && data ? data : NOTHING;
}

async function readFound({ found }: NonNullable<ReturnType<typeof useFound>>, max: number): Promise<string[]> {
  const idsOf = (data: typeof found.data) => data?.pages.flatMap((p) => p.nodes.map((n) => n.id)) ?? [];
  let uids = idsOf(found.data);
  let more = found.hasNextPage;
  while (more && uids.length <= max) {
    const next = await found.fetchNextPage();
    uids = idsOf(next.data);
    more = next.hasNextPage && !next.isError;
  }
  return uids;
}
