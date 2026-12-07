import { useState, type ReactElement } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { ContextMenu } from "../../ui/ContextMenu";
import type { MenuEntry } from "../../ui/Menu";
import { useAccess } from "./AccessProvider";
import { DeleteRole } from "./Delete";
import { useGroupActions } from "./GroupPage";
import { groupOf, roleOf, userOf, type AccessRole, type User, type UserGroup } from "./model";
import { useGo } from "./useGo";
import { useUserActions } from "./UserPage";

/** Меню правой кнопки у строки дерева: роль, пользователь, группа. */
export function TreeMenu({ node, area }: { node: string; area: ReactElement }) {
  const { can } = useSystem();
  const { state } = useAccess();
  const [what, id = ""] = node.split(/:(.*)/s);
  const role = what === "role" && roleOf(state, id);
  if (role) return <RoleMenu role={role} area={area} />;
  const user = can("applyAccess") && what === "user" && userOf(state, id);
  if (user) return <UserMenu user={user} area={area} />;
  const group = can("applyAccess") && what === "ug" && groupOf(state, id);
  if (group) return <GroupMenu group={group} area={area} />;
  return area;
}

function RoleMenu({ role, area }: { role: AccessRole; area: ReactElement }) {
  const t = useT();
  const go = useGo();
  const { can } = useSystem();
  const [deleting, setDeleting] = useState(false);
  const remove: MenuEntry[] =
    role.global.unr || !can("applyAccess")
      ? []
      : [
          { id: "gap", gap: true },
          { id: "delete", label: t("access.deleteRole"), danger: true, onPick: () => setDeleting(true) },
        ];
  const items: MenuEntry[] = [
    { id: "open", label: t("access.open"), onPick: () => go(`role:${role.id}`) },
    { id: "compare", label: t("access.compare"), onPick: () => go("cmp", role.id) },
    ...remove,
  ];
  return (
    <>
      <ContextMenu items={items} area={area} />
      {deleting && <DeleteRole role={role} onClose={() => setDeleting(false)} />}
    </>
  );
}
function UserMenu({ user, area }: { user: User; area: ReactElement }) {
  const { items, windows } = useUserActions(user);
  return (
    <>
      <ContextMenu items={items} area={area} />
      {windows}
    </>
  );
}
function GroupMenu({ group, area }: { group: UserGroup; area: ReactElement }) {
  const { items, windows } = useGroupActions(group);
  return (
    <>
      <ContextMenu items={items} area={area} />
      {windows}
    </>
  );
}
