import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { toggleFavorite, useFavorites } from "../../core/favorites";
import { useDomainChoice, useDomains } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useText } from "../../core/i18n/useText";
import { canDelete, canExclude, isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import type { MenuEntry } from "../../ui/Menu";
import { saveFile } from "../../ui/saveFile";
import { toast } from "../../ui/toasts";
import { csv } from "../contents/items";
import { RemoveDialog } from "../RemoveDialog";
import { useAccept } from "../servers/AcceptDialog";
import { ExcludeDialog } from "../servers/ExcludeDialog";
import { isAllocated } from "../servers/useServerMove";
import { clearSelection, useMark } from "../selection";
import { useTreeView } from "../useTree";
import { commonActions } from "./fields";
import { NO_CHANGE, type Change, type World } from "./plan";
import { RenameDialog } from "./RenameDialog";
import { useArchives, type Selected } from "./useSelected";

/** «Ещё» выборки: пункты и окна, которые они открывают. */
export function useMore(selected: Selected, world: World, plan: (change: Change) => void) {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const mark = useMark();
  const client = useQueryClient();
  const problemText = useProblemText();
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
  const holders = targets.filter((u) => isOf(system, u.kind, "vms.server/1") || isOf(system, u.kind, "core.folder/1"));
  const removed = units.filter((u) => canDelete(system, u.kind));

  const markCameras = async () => {
    try {
      const read = await Promise.all(
        holders.map(({ uid, kind }) =>
          client.query(
            unitsQuery({
              implements: "vms.camera/1",
              ...(isOf(system, kind, "vms.server/1") ? { serverId: uid } : { folderId: uid }),
            }),
          ),
        ),
      );
      const uids = read.flat().map((c) => c.uid);
      if (uids.length) mark(uids, true, { fresh: true });
      else toast(t("bulk.noCameras"));
    } catch (e) {
      toast(problemText(e));
    }
  };
  const star = () => {
    for (const { uid, name } of units)
      if (!favorites.some((f) => f.id === uid)) toggleFavorite({ id: uid, name, slice });
    toast(t("bulk.starred", { n: units.length }));
  };
  const items: MenuEntry[] = [
    { id: "to", gap: true, label: t("bulk.menu.targets", { n: targets.length }) },
    ...commonActions(system, targets).map((a) => ({
      id: `do:${a.id}`,
      label: text(a.label) || a.id,
      onPick: () => plan({ ...NO_CHANGE, action: a.id }),
    })),
    ...(renamed.length
      ? [{ id: "rename", label: t("bulk.menu.rename", { n: renamed.length }), onPick: () => setOpen("rename") }]
      : []),
    ...(allServers && servers.every(isAllocated)
      ? [{ id: "exclude", label: t("server.exclude.menu"), onPick: () => setOpen("exclude") }]
      : []),
    ...(allServers && domain && servers.every((s) => !isAllocated(s))
      ? [{ id: "accept", label: t("bulk.menu.accept", { name: domain.name }), onPick: () => accept(servers) }]
      : []),
    ...(holders.length ? [{ id: "cameras", label: t("bulk.menu.cameras"), onPick: () => void markCameras() }] : []),
    ...(targets.length < units.length
      ? [
          {
            id: "only",
            label: t("bulk.only"),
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
    { id: "star", label: t("bulk.menu.star"), onPick: star },
    { id: "csv", label: t("bulk.menu.csv"), onPick: save },
    { id: "clear", label: t("tree.menu.clear"), onPick: clearSelection },
    ...(removed.length
      ? [
          { id: "gap2", gap: true as const },
          { id: "delete", label: t("tree.menu.delete"), danger: true, onPick: () => setOpen("remove") },
        ]
      : []),
  ];
  const dialogs = (
    <>
      {dialog}
      {open === "rename" && <RenameDialog units={renamed} world={world} onClose={close} />}
      {open === "exclude" && <ExcludeDialog servers={servers} onClose={close} />}
      {open === "remove" && <RemoveDialog ids={units.map((u) => u.uid)} onClose={close} />}
    </>
  );
  return { items, dialogs };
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
    saveFile(`${t("bulk.csv.file")}-${units.length}.csv`, csv([head, ...rows]), "text/csv");
  };
}
