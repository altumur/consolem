import { groupsOf, userOf, type AccessState } from "./model";
import { activeRoles, canSignIn } from "./people";

/** Что потеряют люди от правки: роли, вход, учётные записи. */
export function lossOf(before: AccessState, after: AccessState, today: string) {
  const roles = new Map<string, number>();
  let users = 0;
  let noSignIn = 0;
  for (const u of before.users) {
    const then = userOf(after, u.id);
    const kept = then ? activeRoles(after, then, today).map((r) => r.id) : [];
    const lost = activeRoles(before, u, today).filter((r) => !kept.includes(r.id));
    if (lost.length) users++;
    for (const r of lost) roles.set(r.id, (roles.get(r.id) ?? 0) + 1);
    if (canSignIn(before, u, today) && !(then && canSignIn(after, then, today))) noSignIn++;
  }
  return {
    users,
    roles: [...roles].sort((a, b) => b[1] - a[1]),
    noSignIn,
    /** Созданные синхронизацией, которые останутся без групп */
    orphans: after.users.filter(
      (u) => !u.syncedGroupId && userOf(before, u.id)?.syncedGroupId && !groupsOf(after, u.id).length,
    ).length,
    removed: before.users.length - after.users.length,
  };
}
