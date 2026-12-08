import { useQuery } from "@tanstack/react-query";
import { useT } from "../core/i18n/I18n";
import type { GroupPlace } from "../core/units/group";
import { unitQuery } from "../core/units/queries";
import { FolderContents } from "../tree/contents/FolderContents";
import { Unallocated } from "../tree/servers/Unallocated";
import { CrumbLine, UpTo } from "./Crumbs";
import { FullScreenButton } from "./fullScreen";

/** Открыта группа дерева: «Без папки» или «Нераспределённые серверы». */
export function GroupPage({ group: { group, domainId } }: { group: GroupPlace }) {
  const t = useT();
  const domain = useQuery(unitQuery(domainId)).data;
  const name = t(group === "unalloc" ? "server.unallocated" : "tree.group.nofolder");
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          {group === "nofolder" && domain && <UpTo to={{ id: domainId, name: domain.name, tab: "flds" }} />}
          <CrumbLine steps={domain ? [{ id: domainId, name: domain.name }] : []} name={name} title={name} />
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
