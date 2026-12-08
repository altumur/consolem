import type { AccessKey } from "../../core/api/gen/contract.schemas";
import type { MessageKey } from "../../core/i18n/languages";
import { lastingAdmins } from "./guard";
import { effective, rank, roleLevel, type Target, type World } from "./levels";
import { roleOf, userOf, type AccessRole, type AccessState } from "./model";
import {
  activeHolders,
  activeRoles,
  daysTo,
  holders,
  isActive,
  isEmptyRole,
  isPast,
  isSoon,
  isStale,
  letsIn,
} from "./people";

export interface Issue {
  key: string;
  about: "user" | "group" | "role";
  /** 2 — мешает работать, 1 — пора исправить, 0 — к сведению */
  severity: 0 | 1 | 2;
  text: MessageKey;
  /** date — дата «ГГГГ-ММ-ДД», её показывают на языке человека */
  values: Record<string, string | number>;
  node: string;
  tab?: string;
  fix?: { do: "deleteRole" | "deleteGroup" | "disable" | "unassign"; id: string; roleId?: string };
}
export interface Terms {
  staleDays: number;
  soonDays: number;
  myId: string;
}
export const KEY_SOON_DAYS = 14;

/** Что не используется, истекло или противоречит другим настройкам: сначала важное. */
export function issuesOf(
  world: World,
  state: AccessState,
  terms: Terms,
  targets: readonly Target[] = [],
  keys: readonly AccessKey[] = [],
): Issue[] {
  return [
    ...roleIssues(world, state, targets),
    ...groupIssues(world.today, state),
    ...userIssues(world.today, state, terms),
    ...keyIssues(world.today, state, keys),
  ].sort((a, b) => b.severity - a.severity);
}

function roleIssues(world: World, state: AccessState, targets: readonly Target[]): Issue[] {
  const byId = new Map(targets.map((x) => [x.id, x]));
  return state.roles.flatMap((r) => {
    const list: Issue[] = [];
    const issue = (key: string, severity: Issue["severity"], text: MessageKey, tab: string, values = {}) =>
      list.push({
        key: `${key}:${r.id}`,
        about: "role",
        severity,
        text,
        values: { name: r.name, ...values },
        node: `role:${r.id}`,
        tab,
        ...(key === "unused" && !r.global.unr && { fix: { do: "deleteRole", id: r.id } }),
      });
    const empty = isEmptyRole(r);
    if (!holders(state, r.id).length) issue("unused", 1, "access.issue.roleUnused", "members");
    else if (!empty && !letsIn(r))
      issue("noLogin", 2, "access.issue.roleNoLogin", "global", { n: activeHolders(state, r.id, world.today).length });
    if (empty) issue("empty", 2, "access.issue.roleEmpty", "global");
    const weak = weakExceptions(world, state, r, byId);
    if (weak.objects) issue("weak", 1, "access.issue.roleWeak", "objects", weak);
    const boss = r.supervision.roleId;
    if (boss && (r.supervision.login || r.supervision.export) && !activeHolders(state, boss, world.today).length)
      issue("boss", 2, "access.issue.roleNoBoss", "global", { boss: roleOf(state, boss)?.name ?? boss });
    return list;
  });
}

/** Кому не мешает понижение: другая роль даёт больше, или человек — администратор. */
export function notStopped(world: World, state: AccessState, role: AccessRole, target: Target, cls: string) {
  const { rules, folders, today } = world;
  const own = role.objectAccess[target.id]?.[cls];
  if (!own || rank(rules, cls, own) >= rank(rules, cls, roleLevel(rules, folders, role, target, cls, true).level))
    return [];
  return activeHolders(state, role.id, today).filter(
    (u) => rank(rules, cls, effective(world, state, u, target, cls).level) > rank(rules, cls, own),
  );
}
/** У кого исключение действительно отнимает права. */
export function stopped(world: World, state: AccessState, role: AccessRole, target: Target, cls: string) {
  const { rules, today } = world;
  if (!role.objectAccess[target.id]?.[cls]) return [];
  return activeHolders(state, role.id, today).filter((u) => {
    const now = effective(world, state, u, target, cls).level;
    const plain = effective(world, state, u, target, cls, role.id).level;
    return rank(rules, cls, plain) > rank(rules, cls, now);
  });
}
function weakExceptions(world: World, state: AccessState, role: AccessRole, byId: ReadonlyMap<string, Target>) {
  const people = new Set<string>();
  let objects = 0;
  for (const [id, levels] of role.global.unr ? [] : Object.entries(role.objectAccess)) {
    const target = byId.get(id);
    const found = target ? Object.keys(levels).flatMap((cls) => notStopped(world, state, role, target, cls)) : [];
    if (found.length) objects++;
    for (const u of found) people.add(u.id);
  }
  return { objects, people: people.size };
}

function groupIssues(today: string, state: AccessState): Issue[] {
  const groups = state.groups.flatMap((g) => {
    const list: Issue[] = [];
    const issue = (key: string, severity: Issue["severity"], text: MessageKey, more: Partial<Issue>, values = {}) =>
      list.push({
        key: `${key}:${g.id}`,
        about: "group",
        severity,
        text,
        values: { name: g.name, ...values },
        node: `ug:${g.id}`,
        ...more,
      });
    if (!g.roleIds.length)
      issue("noRoles", 1, "access.issue.groupNoRoles", { tab: "roles", fix: { do: "deleteGroup", id: g.id } });
    if (!g.memberIds.length) issue("noMembers", 1, "access.issue.groupEmpty", { tab: "members" });
    if (g.source?.status === "err")
      issue(
        "sync",
        2,
        "access.issue.groupSync",
        { node: `cat:${g.source.catalogId}`, tab: "groups" },
        { reason: g.source.message },
      );
    if (g.source && g.roleIds.some((id) => roleOf(state, id)?.global.unr))
      issue("admins", 2, "access.issue.groupAdmins", { tab: "roles" });
    if (g.roleIds.length && g.rolesUntil && isPast(g.rolesUntil, today))
      issue("expired", 1, "access.issue.groupExpired", { tab: "roles" }, { date: g.rolesUntil });
    return list;
  });
  const catalogs = state.catalogs
    .filter((c) => c.status === "never")
    .map((c): Issue => ({
      key: `never:${c.id}`,
      about: "group",
      severity: 1,
      text: "access.issue.catalogNever",
      values: { name: c.name },
      node: `cat:${c.id}`,
      tab: "groups",
    }));
  return [...groups, ...catalogs];
}

function userIssues(today: string, state: AccessState, { staleDays, soonDays, myId }: Terms): Issue[] {
  const list: Issue[] = [];
  const admins = lastingAdmins(state);
  const admin = state.roles.find((r) => r.global.unr);
  if (admins.length === 1 && admins[0] && admin)
    list.push({
      key: "oneAdmin",
      about: "user",
      severity: 2,
      text: "access.issue.oneAdmin",
      values: { login: admins[0].login },
      node: `role:${admin.id}`,
      tab: "members",
    });
  for (const u of state.users) {
    const issue = (
      key: string,
      severity: Issue["severity"],
      text: MessageKey,
      values: Issue["values"] = {},
      fix?: Issue["fix"],
    ) =>
      list.push({
        key: `${key}:${u.id}`,
        about: "user",
        severity,
        text,
        values: { login: u.login, ...values },
        node: `user:${u.id}`,
        tab: "account",
        ...(fix && { fix }),
      });
    const off = { do: "disable", id: u.id } as const;
    const date = u.expiresDate;
    if (u.enabled && date && isPast(date, today)) issue("expired", 1, "access.issue.userExpired", { date }, off);
    else if (u.enabled && date && isSoon(date, today, soonDays)) issue("soon", 0, "access.issue.userSoon", { date });
    const hasRoles = activeRoles(state, u, today).length > 0;
    if (isActive(u, today) && !hasRoles) issue("noRoles", 2, "access.issue.userNoRoles", {}, off);
    for (const id of u.roleIds) {
      const end = u.roleUntil[id];
      const role = roleOf(state, id)?.name ?? id;
      if (!end) continue;
      if (isPast(end, today))
        issue(
          `role:${id}`,
          1,
          "access.issue.userRoleExpired",
          { role, date: end },
          { do: "unassign", id: u.id, roleId: id },
        );
      else if (isSoon(end, today, soonDays))
        issue(`roleSoon:${id}`, 0, "access.issue.userRoleSoon", { role, date: end });
    }
    if (hasRoles && u.id !== myId && isStale(u, today, staleDays))
      issue(
        "stale",
        1,
        "access.issue.userStale",
        { days: u.lastLoginDate ? -daysTo(u.lastLoginDate, today) : -1 },
        off,
      );
  }
  return list;
}

export const keyEndsSoon = (key: AccessKey, today: string) =>
  key.state === "active" && isSoon(key.expiresAt, today, KEY_SOON_DAYS);
function keyIssues(today: string, state: AccessState, keys: readonly AccessKey[]): Issue[] {
  return keys.flatMap((k): Issue[] => {
    const expired = k.state === "expired";
    if (!k.expiresAt || (!expired && !keyEndsSoon(k, today))) return [];
    return [
      {
        key: `key:${k.id}`,
        about: "user",
        severity: expired ? 1 : 0,
        text: expired ? "access.issue.keyExpired" : "access.issue.keySoon",
        values: { login: userOf(state, k.userId)?.login ?? k.userId, name: k.name, date: k.expiresAt },
        node: `user:${k.userId}`,
        tab: "keys",
      },
    ];
  });
}
