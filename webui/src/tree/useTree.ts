import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import { useDomainChoice } from "../core/domain/domain";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { groupsOf, type Grouping, type SliceId } from "../core/kinds/system";
import { useNav } from "../core/nav/nav";
import { createBranchReader } from "./branchReader";
import { buildRows, type Pinned } from "./rows";
import { treeShape } from "./shape";
import { isOpen, treeState } from "./treeState";

/** Срез и группировка: из места, затем прежний выбор, затем первая из возможных. */
export function useTreeView() {
  const { slices, layouts, kinds } = useSystem();
  const place = useNav((s) => s.place);
  const groupOf = useStore(treeState, (s) => s.groupOf);
  const slice: SliceId = slices.find((s) => s === place.slice) ?? slices[0] ?? "all";
  const groups = useMemo(() => groupsOf(slice, layouts, kinds), [slice, layouts, kinds]);
  const pick = (g: string | undefined) => groups.find((x) => x === g);
  // Прежняя консоль открывает «Оборудование» по папкам
  const byDefault = pick("folder") ?? groups[0] ?? "layout";
  const group: Grouping =
    pick(place.slice === slice ? place.group : undefined) ??
    pick(groupOf[slice]) ??
    (slice === "det" ? groups[0] : byDefault) ??
    "layout";
  return { slice, group, groups, view: `${slice}|${group}` };
}

/** Строки дерева среза. */
export function useTreeRows({ slice, group, view }: ReturnType<typeof useTreeView>, pinned: Pinned) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const [reader] = useState(() => createBranchReader(client));
  const branches = useSyncExternalStore(reader.subscribe, reader.get);
  const saved = useStore(treeState, (s) => s.open[view]);
  const domain = useDomainChoice();
  const shape = useMemo(
    () =>
      treeShape(
        system,
        slice,
        group,
        {
          nofolder: t("tree.group.nofolder"),
          svcs: t("tree.group.svcs"),
          norec: t("tree.group.norec"),
        },
        domain,
      ),
    [system, slice, group, t, domain],
  );
  // Область по умолчанию раскрыта
  const domains = useMemo(
    () => new Set([...branches].flatMap(([key, b]) => (key.endsWith("|") ? b.nodes.map((n) => n.id) : []))),
    [branches],
  );
  const opened = useMemo(() => new Set(saved), [saved]);
  const { rows, wanted } = useMemo(
    () => buildRows(shape, branches, (id) => opened.has(id) || (domains.has(id) && isOpen(saved, id, true)), pinned),
    [shape, branches, opened, domains, saved, pinned],
  );
  useEffect(() => {
    reader.want(wanted);
  }, [reader, wanted]);
  useEffect(
    () => () => {
      reader.want([]);
    },
    [reader],
  );
  return { rows, branches, shape, more: reader.more };
}
