import type { ReferenceAccess } from "../../core/api/gen/contract.schemas";
import { emptyRights, newRole } from "./edits";
import type { Folders } from "./levels";
import { roleOf, type AccessRole, type AccessState } from "./model";

/** Класс доступа камер: мастер роли задаёт права на папки только для него. */
export const CAMERAS = "cam";
export const MAX_DEPTH = 2;
/** Папки, которые показывает мастер роли. */
export const wizardFolders = (folders: Folders, domain: string | null | undefined) =>
  [...folders.values()].filter((f) => f.depth <= MAX_DEPTH && (!domain || f.domain === domain));

/**
 * Права новой роли по основе: «role:id», «tpl:id» или "" — пусто. У роли берут всё, кроме прав на объекты,
 * прав на папки, которых мастер не показывает, назначений и статуса администратора.
 */
export function baseRights(
  state: AccessState,
  templates: ReferenceAccess["roleTemplates"],
  base: string,
  shown: ReadonlySet<string>,
): AccessRole {
  const [, what, id = ""] = /^(role|tpl):(.*)$/.exec(base) ?? [];
  const role = what === "role" ? roleOf(state, id) : undefined;
  const rights = what === "tpl" ? templates.find((x) => x.id === id)?.rights : undefined;
  if (rights) {
    const { kindAccess, ...global } = rights;
    return newRole("", { global: { ...emptyRights(), ...global }, kindAccess: kindAccess as AccessRole["kindAccess"] });
  }
  if (!role) return newRole("");
  const folderAccess = Object.fromEntries(
    Object.entries(role.folderAccess).flatMap(([folder, levels]) => {
      const level = levels[CAMERAS];
      return level && shown.has(folder) ? [[folder, { [CAMERAS]: level }]] : [];
    }),
  );
  return newRole("", {
    comment: role.comment,
    loginSchedule: role.loginSchedule,
    supervision: { ...role.supervision },
    global: { ...role.global, unr: false },
    kindAccess: { ...role.kindAccess },
    folderAccess,
  });
}
