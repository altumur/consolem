import { useQuery } from "@tanstack/react-query";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import type { GroupPlace } from "../core/units/group";
import { unitQuery } from "../core/units/queries";
import { FolderContents } from "../tree/contents/FolderContents";
import { Unallocated } from "../tree/servers/Unallocated";
import { FullScreenButton } from "./fullScreen";

/** Открыта группа дерева: «Без папки» или «Нераспределённые серверы». */
export function GroupPage({ group: { group, domainId } }: { group: GroupPlace }) {
  const t = useT();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const domain = useQuery(unitQuery(domainId)).data;
  const name = t(group === "unalloc" ? "server.unallocated" : "tree.group.nofolder");
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          <nav className="cr hd-cr" aria-label={t("card.crumbs")}>
            {domain && (
              <span className="cr-it">
                <button
                  type="button"
                  className="cr-link"
                  onClick={() => go({ ...place, app: "hw", node: domainId, tab: "gen" }, { link: true })}
                >
                  {domain.name}
                </button>
                <span className="cr-sep">/</span>
              </span>
            )}
            <span className="cr-it cr-last">
              <span className="cr-cur">{name}</span>
            </span>
          </nav>
          <FullScreenButton />
        </div>
      </div>
      <div className={group === "unalloc" ? "sc sc-unalloc" : "sc"}>
        {group === "unalloc" ? (
          <Unallocated domainId={domainId} />
        ) : (
          <FolderContents
            of="nofolder"
            uid={domainId}
            name={name}
            domainId={domainId}
            up={{ node: domainId, tab: "flds" }}
          />
        )}
      </div>
    </>
  );
}
