import type { ProfileCard } from "../../core/kinds/card";
import { FolderContents } from "../../tree/contents/FolderContents";

export const folderCard: ProfileCard = {
  for: "core.folder/1",
  tabs: () => [{ id: "gen", label: "contents.tab" }],
  Card: ({ unit: { uid, name, parentId, domainId } }) => {
    const domain = domainId ?? "";
    const up = parentId === null ? { node: domain, tab: "flds" } : { node: parentId, tab: "gen" };
    return <FolderContents key={uid} of="folder" uid={uid} name={name} domainId={domain} up={up} />;
  },
};
