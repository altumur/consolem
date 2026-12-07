import type { AccessUser, ReferenceAccess, RoleRow, UserGroup } from "../../../core/api/gen/contract.schemas";

// Расчёт по договору may: внутри роли — исключение объекта, затем папки, затем право по умолчанию; между ролями — наибольшее
const CLASS = "cam";

/** Откуда у роли её уровень. */
export type Source =
  | { from: "unrestricted" }
  | { from: "exception" }
  | { from: "default" }
  /** folders — где задано, via — где лежит камера */
  | { from: "folders"; folders: string[]; via: string };
export interface RoleLevel {
  role: RoleRow;
  level: string;
  source: Source;
}
export interface UserLevel {
  user: AccessUser;
  active: boolean;
  roles: RoleLevel[];
  level: string;
  /** Роль, которая дала уровень */
  best: RoleLevel | null;
  /** Какое правило решило */
  by: "unrestricted" | "max" | "join" | "none";
}
type Levels = Pick<ReferenceAccess, "levels" | "joins" | "visibleFrom">;
export interface CameraPlace {
  uid: string;
  /** Цепочки папок камеры: своя папка, папка над ней … домен */
  chains: string[][];
}

const order = ({ levels }: Levels) => levels[CLASS] ?? [];
export const rank = (ref: Levels, level: string | undefined) => (level ? order(ref).indexOf(level) : -1);
export const sees = (ref: Levels, level: string) => rank(ref, level) >= rank(ref, ref.visibleFrom[CLASS]);

/** Что дают уровни вместе: наибольший, а пары из joins — уровень выше обоих. */
export function join(ref: Levels, values: readonly string[]): string {
  const all = new Set(values);
  for (const j of ref.joins ?? []) if (j.kind === CLASS && j.levels.every((v) => all.has(v))) all.add(j.level);
  return [...all].sort((a, b) => rank(ref, b) - rank(ref, a))[0] ?? order(ref)[0] ?? "";
}

/** Уровень роли на камеру. exception — исключение роли для самой камеры. */
export function roleLevel(ref: Levels, role: RoleRow, place: CameraPlace, exception: string | undefined): RoleLevel {
  if (role.global.unr) return { role, level: order(ref).at(-1) ?? "", source: { from: "unrestricted" } };
  if (exception) return { role, level: exception, source: { from: "exception" } };
  const hits = place.chains.flatMap((chain) => {
    const at = chain.find((id) => role.folderAccess[id]?.[CLASS]);
    const level = at === undefined ? undefined : role.folderAccess[at]?.[CLASS];
    return at !== undefined && level ? [{ at, via: chain[0] ?? at, level }] : [];
  });
  if (!hits.length) return { role, level: role.kindAccess[CLASS] ?? order(ref)[0] ?? "", source: { from: "default" } };
  const level = join(
    ref,
    hits.map((h) => h.level),
  );
  const own = hits.find((h) => h.level === level);
  const folders = own ? [own.at] : hits.map((h) => h.at);
  return { role, level, source: { from: "folders", folders, via: (own ?? hits[0])?.via ?? "" } };
}

/** Действующие роли: личные и ролей групп, без истёкших. */
export function activeRoles(user: AccessUser, groups: readonly UserGroup[], today: string): string[] {
  const alive = (until: string | null | undefined) => !until || until >= today;
  const own = user.roleIds.filter((id) => alive(user.roleUntil[id]));
  const byGroups = groups.filter((g) => g.memberIds.includes(user.id) && alive(g.rolesUntil)).flatMap((g) => g.roleIds);
  return [...new Set([...own, ...byGroups])];
}

export function userLevel(
  ref: Levels,
  user: AccessUser,
  groups: readonly UserGroup[],
  roles: readonly RoleLevel[],
  today: string,
): UserLevel {
  const active = user.enabled && (!user.expiresDate || user.expiresDate >= today);
  const ids = active ? activeRoles(user, groups, today) : [];
  const mine = roles.filter((r) => ids.includes(r.role.id));
  const all = { user, active, roles: mine };
  const admin = mine.find((r) => r.source.from === "unrestricted");
  if (admin) return { ...all, level: admin.level, best: admin, by: "unrestricted" };
  const level = join(
    ref,
    mine.map((r) => r.level),
  );
  if (!mine.length) return { ...all, level, best: null, by: "none" };
  const best = [...mine].sort((a, b) => rank(ref, b.level) - rank(ref, a.level))[0] ?? null;
  return { ...all, level, best, by: best?.level === level ? "max" : "join" };
}
