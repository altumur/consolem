import { useQueryClient } from "@tanstack/react-query";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { toggleFavorite, useFavorites } from "../core/favorites";
import { useT } from "../core/i18n/I18n";
import {
  canDelete,
  canDeleteDomain,
  canExclude,
  canRename,
  inFolders,
  isMovableFolder,
  isOf,
} from "../core/kinds/abilities";
import { cardMenu } from "../core/kinds/cardMenu";
import { useSystem } from "../core/kinds/SystemProvider";
import { nodeLink } from "../core/nav/link";
import { useNav } from "../core/nav/nav";
import { useBusy } from "../core/ops/queue";
import { groupPlace } from "../core/units/group";
import { unitQuery } from "../core/units/queries";
import { placeFor } from "../form/add/entries";
import { openAddWizard } from "../form/add/store";
import { canAddUnder } from "../form/AddDialog";
import { openDetectorWizard } from "../form/detectors/wizard/draft";
import { takesDetectors } from "../form/detectors/wizard/usePlan";
import type { MenuEntry } from "../ui/Menu";
import { toast } from "../ui/toasts";
import { useFolderMove, type FolderTask } from "./FolderDialog";
import type { NodeRow } from "./rows";
import { clearSelection, showSelection, useSelection } from "./selection";
import { canAddServers, openAddServers } from "./servers/openAddServers";
import { useTreeView } from "./useTree";

/** Вырезанное в дереве: ждёт «Вставить». */
const cut = createStore<{ ids: readonly string[] }>(() => ({ ids: [] }));
export const useCut = () => useStore(cut, (s) => s.ids);

interface RowActions {
  open: (row: NodeRow) => void;
  rename: (row: NodeRow) => void;
  collapse: (row: NodeRow) => void;
  remove: (ids: readonly string[]) => void;
  folder: (task: FolderTask) => void;
  add: (uid: string) => void;
}

/** Вырезать и вставить: перенос между папками. */
export function useCutPaste() {
  const system = useSystem();
  const move = useFolderMove();
  const ids = useCut();
  const movable = (kind: string) => inFolders(system, kind) || isMovableFolder(system, kind);
  const target = (row: NodeRow) =>
    !row.node.group &&
    !ids.includes(row.node.id) &&
    (isOf(system, row.node.kind, "core.folder/1") || isOf(system, row.node.kind, "core.domain/1"));
  return {
    ids,
    movable,
    target,
    cut: (what: readonly string[]) => {
      cut.setState({ ids: what });
    },
    paste: (row: NodeRow) => {
      cut.setState({ ids: [] });
      void move({ ids, how: "move" }, row.node.id);
    },
  };
}

/** «Открыть в новой вкладке» и «Копировать ссылку». */
function useLinks({ slice, group }: Pick<ReturnType<typeof useTreeView>, "slice" | "group">) {
  const t = useT();
  return (id: string) => {
    const href = nodeLink({ node: id, slice, group, tab: "gen" });
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(new URL(href, location.href).href);
        toast(t("tree.menu.copied"));
      } catch {
        toast(t("tree.menu.notCopied"));
      }
    };
    return [
      item("tab", t("tree.menu.newTab"), () => window.open(href, "_blank", "noopener")),
      item("link", t("tree.menu.copyLink"), () => void copy()),
    ];
  };
}
export function useLinkItems(uid: string): MenuEntry[] {
  return useLinks(useTreeView())(uid);
}

/** Как называется удаление объекта; null — его нельзя убрать. */
export function useRemoveLabel() {
  const t = useT();
  const system = useSystem();
  return (kind: string, allocated = true): string | null => {
    if (canExclude(system, kind)) return allocated ? t("server.exclude.menu") : null;
    if (canDeleteDomain(system, kind)) return t("domain.delete");
    return canDelete(system, kind) ? t("tree.menu.delete") : null;
  };
}

/** Меню строки. Отмечено несколько — действия над всеми. */
export function useRowMenu({ slice, group }: ReturnType<typeof useTreeView>, act: RowActions) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const marked = useSelection((s) => s.ids);
  const favorites = useFavorites();
  const place = useNav((s) => s.place);
  const clip = useCutPaste();
  const busy = useBusy();
  const links = useLinks({ slice, group });
  const removeLabel = useRemoveLabel();

  return (row: NodeRow): MenuEntry[] => {
    const { id, name, kind, unit } = row.node;
    const collapse = row.open ? [item("collapse", t("tree.menu.collapse"), () => act.collapse(row))] : [];
    const servers = (domainId: string) => [item("servers", t("addto.serversMenu"), () => openAddServers(domainId))];
    if (row.node.group) {
      const place = groupPlace(id);
      return groups(collapse, place?.group === "unalloc" && canAddServers(system) ? servers(place.domainId) : []);
    }
    if (marked.size > 1 && marked.has(id)) {
      const ids = [...marked];
      return groups(
        [
          item("setUp", t("tree.menu.setUp", { n: ids.length }), showSelection),
          item("move", t("tree.menu.moveMany", { n: ids.length }), () => act.folder({ ids, how: "move" })),
          item("add", t("tree.menu.addMany", { n: ids.length }), () => act.folder({ ids, how: "add" })),
          item("clear", t("tree.menu.clear"), clearSelection),
        ],
        [{ ...item("delete", t("tree.menu.deleteMany", { n: ids.length }), () => act.remove(ids)), danger: true }],
      );
    }
    const allocated = row.node.parentId?.startsWith("unalloc:") !== true;
    const devices = allocated ? placeFor(system, { uid: id, kind, domainId: unit?.domainId }) : null;
    const removal = removeLabel(kind, allocated);
    const starred = favorites.some((f) => f.id === id);
    const foldered = inFolders(system, kind) && (unit?.domainId ?? null) !== null;
    return groups(
      [...(place.node === id ? [] : [item("open", t("tree.menu.open"), () => act.open(row))]), ...links(id)],
      collapse,
      [
        ...(devices ? [item("devices", t("addto.devices"), () => openAddWizard(devices))] : []),
        ...(isOf(system, kind, "core.domain/1") && canAddServers(system) ? servers(id) : []),
        ...(canAddUnder(system, kind) ? [item("add", t("card.add"), () => act.add(id))] : []),
        ...(takesDetectors(system, kind)
          ? [item("detectors", t("tree.menu.addDetectors"), () => openDetectorWizard({ uid: id, name }))]
          : []),
      ],
      [
        ...(clip.movable(kind) ? [item("cut", t("tree.menu.cut"), () => clip.cut([id]), "Ctrl+X")] : []),
        ...(clip.ids.length && clip.target(row)
          ? [item("paste", t("tree.menu.paste"), () => clip.paste(row), "Ctrl+V")]
          : []),
        ...(foldered || isMovableFolder(system, kind)
          ? [item("move", t("tree.menu.move"), () => act.folder({ ids: [id], how: "move" }))]
          : []),
        ...(foldered ? [item("addFolder", t("tree.menu.addTo"), () => act.folder({ ids: [id], how: "add" }))] : []),
        ...(!busy.has(id) && canRename(system, client.getQueryData(unitQuery(id).queryKey) ?? { kind })
          ? [item("rename", t("tree.menu.rename"), () => act.rename(row), "F2")]
          : []),
        ...cardMenu(system, kind).map(({ id: key, label, run }) =>
          item(key, t(label), () => {
            act.open(row);
            run(id);
          }),
        ),
        item("favorite", t(starred ? "tree.menu.unstar" : "tree.menu.star"), () => toggleFavorite({ id, name, slice })),
      ],
      removal ? [{ ...item("delete", removal, () => act.remove([id]), "Delete"), danger: true }] : [],
    );
  };
}

function item(id: string, label: string, run: () => unknown, key?: string) {
  return {
    id,
    label: (
      <>
        <span className="tctx-lbl">{label}</span>
        {key && <span className="tctx-key">{key}</span>}
      </>
    ),
    onPick: () => {
      run();
    },
  };
}
function groups(...list: MenuEntry[][]): MenuEntry[] {
  return list.filter((g) => g.length).flatMap((g, i) => (i ? [{ id: `gap${i}`, gap: true as const }, ...g] : g));
}
