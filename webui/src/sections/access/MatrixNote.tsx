import { Fragment } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { useAccess } from "./AccessProvider";
import { nestedOwn } from "./levels";
import { roleOf } from "./model";
import { useRich } from "./useRich";
import { useWords } from "./useWords";
import { FolderLink } from "./Why";

export interface Edited {
  roleId: string;
  folder: string;
  cls: string;
}
interface Props {
  edited: Edited;
  inFolder: boolean;
  onClose: () => void;
  onClear: (folders: string[]) => void;
}
/** Папку поправили, а внутри есть папки со своим значением: на них правка не действует. */
export function MatrixNote({ edited, inFolder, onClose, onClear }: Props) {
  const t = useT();
  const rich = useRich();
  const words = useWords();
  const { state, world } = useAccess();
  const { cls, folder } = edited;
  const role = roleOf(state, edited.roleId);
  const nested = role ? nestedOwn(world.folders, role, folder, cls) : [];
  if (!role || !nested.length) return null;
  const own = role.folderAccess[folder]?.[cls];
  const level = own && words.level(cls, own);
  const values = {
    cls: words.cls(cls),
    name: words.place(folder),
    n: nested.length,
    list: (
      <>
        {nested.slice(0, 4).map((f, i) => (
          <Fragment key={f.id}>
            {i > 0 && ", "}
            <FolderLink role={role} folder={f.id} cls={cls} inFolder={inFolder} /> —{" "}
            {words.level(cls, role.folderAccess[f.id]?.[cls] ?? null)}
          </Fragment>
        ))}
        {nested.length > 4 && t("access.andMore", { list: "", n: nested.length - 4 })}
      </>
    ),
  };
  return (
    <div className="nt acc-ovnote">
      <div>{level ? rich("access.nestedSet", { ...values, level }) : rich("access.nestedUnset", values)}</div>
      <div className="acc-ovnote-a">
        <Button small onClick={() => onClear(nested.map((f) => f.id))}>
          {level ? t("access.nestedTake", { level }) : t("access.nestedClear")}
        </Button>
        <Button small onClick={onClose}>
          {t("access.keep")}
        </Button>
      </div>
    </div>
  );
}
