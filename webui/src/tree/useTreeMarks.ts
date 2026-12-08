import { useMemo } from "react";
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
  const here = () => ({ shownAt: nav.getState().place });

  const marks = useMemo(() => {
    const out = new Map<string, Mark>();
    if (ids.size)
      for (const row of rows) if (row.type === "node") out.set(row.key, rowMark(rows, row, shape, ids, inside));
    return out;
  }, [rows, shape, ids, inside]);

  /** Галочка: устройство само, у папки, сервера и группы — содержимое. */
  const check = async (row: NodeRow) => {
    const { id } = row.node;
    const now = selection.getState();
    if (!shape.holds(row.node)) {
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
      const on = !selection.getState().ids.has(row.node.id);
      // Первый отмеченный открыт
      if (on && !selection.getState().ids.size) nav.getState().go({ ...nav.getState().place, node: row.node.id });
      mark([row.node.id], on, { anchor: row.key, ...here() });
    },
    range: (row: NodeRow, current: string | null) => {
      const anchor = selection.getState().anchor ?? current ?? row.key;
      const picked = rowsBetween(rows, anchor, row).map((r) => r.node.id);
      mark(picked, true, { fresh: true, anchor, ...here() });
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
