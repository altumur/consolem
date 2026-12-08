import { toggleFavorite, useFavorites } from "../core/favorites";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { groupPlace } from "../core/units/group";
import { useNames } from "../form/RefField";
import type { MenuEntry } from "../ui/Menu";
import { toast } from "../ui/toasts";
import { bulk } from "./bulk/draft";
import { menuGroups, menuItem } from "./menuItems";
import type { NodeRow } from "./rows";
import { clearSelection, showSelection, useSelection } from "./selection";
import { canAddServers, openAddServers } from "./servers/openAddServers";
import { useUnitMenu } from "./useUnitMenu";
import { openTask } from "./unitTasks";
import { useTreeView } from "./useTree";

/** Меню строки. Отмечено несколько — действия над всеми. */
export function useRowMenu() {
  const t = useT();
  const system = useSystem();
  const marked = useSelection((s) => s.ids);
  const unitMenu = useUnitMenu();
  const star = useStarMarked();

  return ({ node }: NodeRow): MenuEntry[] => {
    const { id, name, kind, unit, parentId } = node;
    if (node.group) {
      const place = groupPlace(id);
      if (place?.group !== "unalloc" || !canAddServers(system)) return [];
      return [menuItem("servers", t("addto.serversMenu"), () => openAddServers(place.ownerId), { icon: "plus" })];
    }
    if (marked.size > 1 && marked.has(id)) {
      const ids = [...marked];
      const n = ids.length;
      const ask = (what: "on" | "off" | "csv") => () => {
        showSelection();
        bulk.setState({ ask: what });
      };
      const folder = (how: "move" | "add") => () => openTask({ do: "folder", task: { ids, how } });
      return menuGroups(
        [
          menuItem("setUp", t("tree.menu.setUp", { n }), showSelection, { icon: "square-check" }),
          menuItem("on", t("tree.menu.enableMany", { n }), ask("on")),
          menuItem("off", t("tree.menu.disableMany", { n }), ask("off")),
        ],
        [
          menuItem("move", t("tree.menu.moveMany", { n }), folder("move"), { icon: "folder" }),
          menuItem("add", t("tree.menu.addMany", { n }), folder("add"), { icon: "folder" }),
          menuItem("star", t("tree.menu.starMany", { n }), star, { icon: "star" }),
          menuItem("csv", t("tree.menu.csv"), ask("csv")),
          menuItem("clear", t("tree.menu.clear"), clearSelection),
        ],
        [menuItem("delete", t("tree.menu.deleteMany", { n }), () => openTask({ do: "remove", ids }), { danger: true })],
      );
    }
    const domainId = unit?.domainId ?? (isOf(system, kind, "core.domain/1") ? id : null);
    const free = parentId?.startsWith("unalloc:") === true;
    return unitMenu({ id, name, kind, domainId, parentId, free });
  };
}

function useStarMarked() {
  const t = useT();
  const ids = useSelection((s) => s.ids);
  const names = useNames(ids.size > 1 ? [...ids] : []);
  const favorites = useFavorites();
  const { slice } = useTreeView();
  return () => {
    const fresh = [...ids].filter((id) => !favorites.some((f) => f.id === id));
    for (const id of fresh) toggleFavorite({ id, name: names.get(id) ?? "", slice });
    toast(t("bulk.starred", { n: fresh.length }));
  };
}
