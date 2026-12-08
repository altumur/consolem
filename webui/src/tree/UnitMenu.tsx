import { useState } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { toggleFavorite, useFavorites } from "../core/favorites";
import { useT } from "../core/i18n/I18n";
import { inFolders, isMovableFolder } from "../core/kinds/abilities";
import { cardMenu } from "../core/kinds/cardMenu";
import { useSystem } from "../core/kinds/SystemProvider";
import { Button } from "../ui/Button";
import { ButtonChevron } from "../ui/Chevron";
import { Icon } from "../ui/Icon";
import { Menu, type MenuEntry } from "../ui/Menu";
import { FolderDialog, type FolderTask } from "./FolderDialog";
import { RemoveDialog } from "./RemoveDialog";
import { useLinkItems, useRemoveLabel } from "./rowMenu";
import { useTreeView } from "./useTree";

/** «Ещё» в шапке карточки. */
export function UnitMenu({ unit, extra = [] }: { unit: Unit; extra?: MenuEntry[] }) {
  const t = useT();
  const system = useSystem();
  const links = useLinkItems(unit.uid);
  const [task, setTask] = useState<FolderTask | null>(null);
  const [removing, setRemoving] = useState(false);
  const removeLabel = useRemoveLabel();
  const ids = [unit.uid];
  const foldered = inFolders(system, unit.kind) && unit.domainId;
  const items: MenuEntry[] = [...links, ...extra];
  if (foldered || isMovableFolder(system, unit.kind))
    items.push({ id: "move", label: t("tree.menu.move"), onPick: () => setTask({ ids, how: "move" }) });
  if (foldered) items.push({ id: "add", label: t("tree.menu.addTo"), onPick: () => setTask({ ids, how: "add" }) });
  for (const { id, label, run } of cardMenu(system, unit.kind))
    items.push({ id, label: t(label), onPick: () => run(unit.uid) });
  const removal = removeLabel(unit.kind, unit.properties["allocated"] !== false);
  if (removal)
    items.push(
      { id: "gap", gap: true },
      { id: "delete", label: removal, danger: true, onPick: () => setRemoving(true) },
    );
  return (
    <>
      <Menu
        button={
          <Button small>
            {t("common.more")}
            <ButtonChevron />
          </Button>
        }
        items={items}
      />
      {task && <FolderDialog task={task} onClose={() => setTask(null)} />}
      {removing && <RemoveDialog ids={ids} onClose={() => setRemoving(false)} />}
    </>
  );
}

export function StarButton({ unit: { uid, name } }: { unit: Unit }) {
  const t = useT();
  const { slice } = useTreeView();
  const on = useFavorites().some((f) => f.id === uid);
  const label = t(on ? "tree.menu.unstar" : "tree.menu.star");
  return (
    <Button
      small
      className={on ? "fav-btn fav-only on" : "fav-btn fav-only"}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={() => toggleFavorite({ id: uid, name, slice })}
    >
      <Icon name="star" />
    </Button>
  );
}
