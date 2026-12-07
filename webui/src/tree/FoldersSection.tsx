import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getTreePaths } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { FolderDialog, useFolderMove } from "./FolderDialog";

/** Папки, в которых лежит объект. */
export function FoldersSection({ unit }: { unit: Unit }) {
  const t = useT();
  const system = useSystem();
  const go = useNav((s) => s.go);
  const place = useNav((s) => s.place);
  const move = useFolderMove();
  const [adding, setAdding] = useState(false);
  const direct = unit.folders ?? [];
  const paths = useQuery({
    queryKey: ["path", "folders", unit.uid, direct.join()],
    queryFn: () => getTreePaths({ layout: "folders", ids: unit.uid }),
    placeholderData: (was) => was,
  });
  const rows = (paths.data?.items[0]?.chains ?? []).flatMap((chain) => {
    const folders = chain.filter((n) => isOf(system, n.kind, "core.folder/1"));
    const last = folders.at(-1);
    return last ? [{ uid: last.id, name: folders.map((f) => f.name).join(" / ") }] : [];
  });
  return (
    <>
      <div className="lst-bar">
        <Button small onClick={() => setAdding(true)}>
          <Icon name="plus" />
          {t("folder.addTo")}
        </Button>
      </div>
      {rows.map(({ uid, name }) => (
        <div
          className="it"
          key={uid}
          role="link"
          tabIndex={0}
          onClick={() => go({ ...place, app: "hw", node: uid, tab: "gen" }, { link: true })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target === e.currentTarget)
              go({ ...place, app: "hw", node: uid, tab: "gen" }, { link: true });
          }}
        >
          <Icon name="folder" />
          <span>
            {name}
            <small>{t(direct.includes(uid) ? "folder.direct" : "folder.viaParent")}</small>
          </span>
          {direct.includes(uid) && (
            <Button
              small
              onClick={(e) => {
                e.stopPropagation();
                void move({ ids: [unit.uid], how: "remove" }, uid);
              }}
            >
              {t("folder.remove")}
            </Button>
          )}
        </div>
      ))}
      {paths.data && !rows.length && <p className="sub">{t("folder.none")}</p>}
      {adding && <FolderDialog task={{ ids: [unit.uid], how: "add" }} onClose={() => setAdding(false)} />}
    </>
  );
}
