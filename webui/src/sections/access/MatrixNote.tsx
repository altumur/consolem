import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { useAccess } from "./AccessProvider";
import { nestedOwn } from "./levels";
import { roleOf } from "./model";
import { useWords } from "./useWords";

export interface Edited {
  roleId: string;
  folder: string;
  cls: string;
}
/** Папку поправили, а внутри есть папки со своим значением: на них правка не действует. */
export function MatrixNote({
  edited,
  onClose,
  onClear,
}: {
  edited: Edited;
  onClose: () => void;
  onClear: (folders: string[]) => void;
}) {
  const t = useT();
  const words = useWords();
  const { state, world } = useAccess();
  const { cls, folder } = edited;
  const role = roleOf(state, edited.roleId);
  const nested = role ? nestedOwn(world.folders, role, folder, cls) : [];
  if (!role || !nested.length) return null;
  const level = role.folderAccess[folder]?.[cls];
  const list = nested
    .slice(0, 4)
    .map((f) => `«${words.place(f.id)}» — ${words.level(cls, role.folderAccess[f.id]?.[cls] ?? null)}`);
  const names =
    nested.length > 4 ? t("access.andMore", { list: list.join(", "), n: nested.length - 4 }) : list.join(", ");
  const values = { name: words.place(folder), n: nested.length, list: names };
  return (
    <div className="nt acc-ovnote">
      <div>
        <b>{words.cls(cls)}</b>:{" "}
        {level ? t("access.nestedSet", { ...values, level: words.level(cls, level) }) : t("access.nestedUnset", values)}
      </div>
      <div className="acc-ovnote-a">
        <Button small onClick={() => onClear(nested.map((f) => f.id))}>
          {level ? t("access.nestedTake", { level: words.level(cls, level) }) : t("access.nestedClear")}
        </Button>
        <Button small onClick={onClose}>
          {t("access.keep")}
        </Button>
      </div>
    </div>
  );
}
