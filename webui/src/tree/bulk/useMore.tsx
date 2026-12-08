import { useQueries } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { toggleFavorite, useFavorites } from "../../core/favorites";
import { useDomainChoice, useDomains } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { canDelete, canExclude, isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import type { MenuEntry } from "../../ui/Menu";
import { csv, saveCsv } from "../../ui/csv";
import { toast } from "../../ui/toasts";
import { RemoveDialog } from "../RemoveDialog";
import { useAccept } from "../servers/AcceptDialog";
import { ExcludeDialog } from "../servers/ExcludeDialog";
import { isAllocated } from "../servers/useServerMove";
import { clearSelection, useMark } from "../selection";
import { useTreeView } from "../useTree";
import { bulk } from "./draft";
import type { SoloAction } from "./SoloCard";
import { bulkFields, commonActions } from "./fields";
import { NO_CHANGE, type Change, type World } from "./plan";
import { RenameDialog } from "./RenameDialog";
import { useArchives, type Selected } from "./useSelected";

/** «Ещё» выборки: пункты и окна, которые они открывают. */
export function useMore(selected: Selected, world: World, plan: (change: Change) => void) {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const mark = useMark();
  const { slice } = useTreeView();
  const favorites = useFavorites();
  const save = useCsv(selected);
  const [open, setOpen] = useState<"rename" | "exclude" | "remove" | null>(null);
  const { units, targets } = selected;
  const close = () => setOpen(null);

  const renamed = targets.filter(world.canRename);
  const servers = targets.filter((u) => canExclude(system, u.kind));
  const allServers = servers.length > 0 && servers.length === targets.length;
  const domains = useDomains().data ?? [];
  const chosen = useDomainChoice();
  const domain = domains.find((d) => d.uid === (chosen ?? servers[0]?.domainId)) ?? domains[0];
  const { accept, dialog } = useAccept(domain?.uid ?? "");
  const holders = targets.filter((u) =>
    ["vms.server/1", "core.folder/1", "core.domain/1"].some((p) => isOf(system, u.kind, p)),
  );
  const removed = units.filter((u) => canDelete(system, u.kind));

  const cameras = useQueries({
    queries: holders.map(({ uid, kind }) =>
      unitsQuery({
        implements: "vms.camera/1",
        ...(isOf(system, kind, "vms.server/1")
          ? { serverId: uid }
          : isOf(system, kind, "core.domain/1")
            ? { domainId: uid }
            : { folderId: uid }),
      }),
    ),
    combine: (all) => [...new Set(all.flatMap((q) => q.data?.map((c) => c.uid) ?? []))],
  });
  const markCameras = () => mark(cameras, true, { fresh: true });
  const star = () => {
    for (const { uid, name } of units)
      if (!favorites.some((f) => f.id === uid)) toggleFavorite({ id: uid, name, slice });
    toast(t("bulk.starred", { n: units.length }));
  };
  const part = targets.length < units.length;
  const of = (n: number) => (part ? t("bulk.menu.of", { n, total: units.length }) : String(n));
  const renameItem = renamed.length
    ? [{ id: "rename", label: t("bulk.menu.rename", { n: of(renamed.length) }), run: () => setOpen("rename") }]
    : [];
  const acceptItem =
    allServers && domain && servers.every((s) => !isAllocated(s))
      ? [
          {
            id: "accept",
            label: t("bulk.menu.accept", { name: domain.name }),
            primary: true,
            run: () => accept(servers),
          },
        ]
      : [];
  const excludeItem =
    allServers && servers.every(isAllocated)
      ? [{ id: "exclude", label: t("bulk.menu.exclude", { n: of(servers.length) }), run: () => setOpen("exclude") }]
      : [];
  const camerasItem = cameras.length
    ? [{ id: "cameras", label: t("bulk.menu.cameras", { n: cameras.length }), run: markCameras }]
    : [];
  const deleteItem = removed.length
    ? [{ id: "delete", label: t("bulk.menu.delete", { n: removed.length }), run: () => setOpen("remove") }]
    : [];
  const asItems = (list: SoloAction[]): MenuEntry[] => list.map(({ id, label, run }) => ({ id, label, onPick: run }));
  const withLogin = targets.filter((u) => bulkFields(system, [u]).some(([name]) => name === "login")).length;
  const items: MenuEntry[] = [
    { id: "to", gap: true, label: t(part ? "bulk.menu.part" : "bulk.menu.targets", { n: targets.length }) },
    ...commonActions(system, targets).map((a) => ({
      id: `do:${a.id}`,
      label: text(a.label) || a.id,
      onPick: () => plan({ ...NO_CHANGE, action: a.id }),
    })),
    ...(withLogin
      ? [
          {
            id: "login",
            label: t("bulk.menu.login", { n: of(withLogin) }),
            onPick: () => bulk.setState({ tab: "gen" }),
          },
        ]
      : []),
    ...asItems([...renameItem, ...excludeItem, ...acceptItem, ...camerasItem]),
    ...(part
      ? [
          {
            id: "only",
            label: `${t("bulk.only")} (${targets.length})`,
            onPick: () =>
              mark(
                targets.map((u) => u.uid),
                true,
                { fresh: true },
              ),
          },
        ]
      : []),
    { id: "gap", gap: true },
    { id: "all", gap: true, label: t("bulk.menu.all", { n: units.length }) },
    { id: "star", label: t("bulk.menu.star", { n: units.length }), onPick: star },
    { id: "csv", label: t("bulk.menu.csv", { n: units.length }), onPick: save },
    { id: "clear", label: t("tree.menu.clear"), onPick: clearSelection },
    ...(deleteItem.length ? [{ id: "gap2", gap: true as const }, ...asItems(deleteItem)] : []),
  ];
  const actions: SoloAction[] = [
    ...camerasItem,
    ...renameItem,
    ...acceptItem,
    ...excludeItem,
    ...deleteItem.map((a) => ({ ...a, danger: true })),
  ];
  const dialogs = (
    <>
      {dialog}
      {open === "rename" && <RenameDialog units={renamed} world={world} onClose={close} />}
      {open === "exclude" && <ExcludeDialog servers={servers} onClose={close} />}
      {open === "remove" && <RemoveDialog ids={units.map((u) => u.uid)} onClose={close} />}
    </>
  );
  return { items, actions, dialogs, save };
}

/** Выборка файлом CSV. */
function useCsv({ units, items }: Selected) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const archives = new Map(useArchives().map((a) => [a.uid, a.name]));
  const byId = new Map(items.map((i) => [i.node.id, i]));
  const word = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const mode = ({ kind, properties }: Unit) => {
    const code = word(properties["recordMode"]);
    const labels = (kinds.get(kind)?.schema as { properties?: Record<string, { "x-enum-labels"?: object }> })
      .properties?.["recordMode"]?.["x-enum-labels"] as Record<string, Parameters<typeof text>[0]> | undefined;
    return text(labels?.[code]) || code;
  };
  return () => {
    const head = (
      ["name", "short", "kindName", "ip", "vendor", "model", "server", "archive", "mode", "enabled"] as const
    ).map((c) => t(`bulk.csv.${c}`));
    const rows = units.map((u) => {
      const p = u.properties;
      const item = byId.get(u.uid);
      return [
        u.name,
        word(p["short"]),
        item?.kindName ?? "",
        word(p["ip"]),
        word(p["vendor"]),
        word(p["model"]),
        item?.server ?? "",
        archives.get(word(p["archiveId"])) ?? "",
        mode(u),
        t(p["enabled"] === false ? "common.no" : "common.yes"),
      ];
    });
    saveCsv(`${t("bulk.csv.file")}-${units.length}.csv`, csv([head, ...rows]));
  };
}
