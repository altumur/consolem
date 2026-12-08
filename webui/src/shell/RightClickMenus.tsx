import { useQueryClient } from "@tanstack/react-query";
import { useT } from "../core/i18n/I18n";
import { nodeLink } from "../core/nav/link";
import { useNav } from "../core/nav/nav";
import { groupPlace } from "../core/units/group";
import { unitNode, unitQuery } from "../core/units/queries";
import { menuItem } from "../tree/menuItems";
import { useRowMenu } from "../tree/rowMenu";
import { useOpened } from "../tree/useOpened";
import { useTreeView } from "../tree/useTree";
import type { MenuEntry } from "../ui/Menu";
import { RightClick } from "../ui/RightClick";

/** Правая кнопка вне деревьев: строка или ссылка на объект, пустое место карточки, поле, выделенный текст. */
export function RightClickMenus() {
  const t = useT();
  const client = useQueryClient();
  const hardware = useNav((s) => s.place.app === "hw");
  const go = useNav((s) => s.go);
  const opened = useOpened();
  const rowMenu = useRowMenu();
  const { slice, group } = useTreeView();

  // В другом разделе — только дорога к объекту
  const links = (id: string): MenuEntry[] => [
    menuItem("open", t("tree.menu.open"), () => go({ app: "hw", node: id }, { link: true }), { main: true }),
    menuItem(
      "tab",
      t("tree.menu.newTab"),
      () => window.open(nodeLink({ node: id, slice, group, tab: "gen" }), "_blank", "noopener"),
      { icon: "newTab" },
    ),
  ];
  const unit = async (id: string): Promise<MenuEntry[]> => {
    if (!hardware) return links(id);
    if (groupPlace(id))
      return rowMenu({ node: { id, kind: "", name: "", parentId: null, hasChildren: true, group: true } });
    try {
      const read = await client.query(unitQuery(id));
      return rowMenu({ node: unitNode(read), unit: read });
    } catch {
      return [];
    }
  };
  return <RightClick unit={unit} place={() => (hardware && opened ? unit(opened) : Promise.resolve([]))} />;
}
