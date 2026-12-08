import { useState } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { otherGroups, placeFor } from "../form/add/entries";
import { openAddWizard } from "../form/add/store";
import { AddDialog, canAddUnder } from "../form/AddDialog";
import { lazyPart } from "../ui/lazyPart";
import { Button } from "../ui/Button";
import { ButtonChevron } from "../ui/Chevron";
import { Icon } from "../ui/Icon";
import { Menu, type MenuEntry } from "../ui/Menu";
import { canAddServers, openAddServers } from "./servers/openAddServers";
import { isAllocated } from "./servers/useServerMove";

const NewArchive = lazyPart(async () => (await import("../form/storage/newArchive/NewArchive")).NewArchive);

/** «Добавить» в шапке карточки: устройства, а под стрелкой — остальное. */
export function AddButton({ unit }: { unit: Unit }) {
  const t = useT();
  const system = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  /** Из каких видов выбирать; null — из всех, что бывают под объектом */
  const [adding, setAdding] = useState<{ kinds: readonly string[] | null } | null>(null);
  const [newArchive, setNewArchive] = useState(false);
  // Нераспределённый сервер ещё не в домене
  const inDomain = isAllocated(unit);
  const devices = inDomain ? placeFor(system, unit) : null;
  const others = inDomain ? otherGroups(system, unit) : [];
  const menu: MenuEntry[] = [
    ...(isOf(system, unit.kind, "core.domain/1") && canAddServers(system)
      ? [{ id: "servers", label: t("addto.servers"), onPick: () => openAddServers(unit.uid) }]
      : []),
    ...others.map(({ id, kinds }) => ({
      id,
      label: t(`addto.${id}`),
      onPick: () => (id === "archive" ? setNewArchive(true) : setAdding({ kinds })),
    })),
  ];
  const folder = devices?.folderId !== undefined;
  const bare = menu.length === 0 && inDomain && canAddUnder(system, unit.kind);
  return (
    <>
      {bare && (
        <Button small onClick={() => setAdding({ kinds: null })}>
          <Icon name="plus" />
          {t(folder ? "addto.folder" : "card.add")}
        </Button>
      )}
      <span className="btn-split">
        {devices && (
          <Button small primary={folder} onClick={() => openAddWizard(devices)}>
            <Icon name="plus" />
            {t(folder ? "addto.intoFolder" : "add.title")}
          </Button>
        )}
        {menu.length > 0 && (
          <Menu
            button={
              <Button
                small
                className={devices ? "btn-split-arrow" : ""}
                aria-label={t("addto.more")}
                title={t("addto.more")}
              >
                {!devices && t("addto.more")}
                <ButtonChevron />
              </Button>
            }
            items={menu}
          />
        )}
      </span>
      {newArchive && <NewArchive place={unit} onClose={() => setNewArchive(false)} />}
      {adding && (
        <AddDialog
          parent={unit}
          {...(adding.kinds && { kinds: adding.kinds })}
          onClose={() => setAdding(null)}
          onCreated={({ uid }) => go({ ...place, app: "hw", node: uid, tab: "gen" }, { link: true })}
        />
      )}
    </>
  );
}
