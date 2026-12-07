import { expect, test } from "vitest";
import type { AccessUser, RoleRow, UserGroup } from "../../../core/api/gen/contract.schemas";
import { join, roleLevel, sees, userLevel } from "./levels";

const ref = {
  levels: { cam: ["FORBID", "ONLY_ARCHIVE", "MON", "ARCHIVE", "FULL"] },
  joins: [{ kind: "cam", levels: ["MON", "ONLY_ARCHIVE"], level: "ARCHIVE" }],
  visibleFrom: { cam: "ONLY_ARCHIVE" },
};
interface Rights {
  unr?: boolean;
  folders?: RoleRow["folderAccess"];
  own?: string;
}
const role = (id: string, { unr = false, folders = {}, own }: Rights) =>
  ({
    id,
    global: { unr },
    folderAccess: folders,
    kindAccess: own ? { cam: own } : {},
  }) as unknown as RoleRow;
const user = (extra: Partial<AccessUser>) =>
  ({ id: "u", enabled: true, expiresDate: null, roleIds: [], roleUntil: {}, ...extra }) as AccessUser;
const place = {
  uid: "c",
  chains: [
    ["hall", "house", "dom"],
    ["gate", "dom"],
  ],
};

test("роль: исключение важнее папок, папки — важнее права по умолчанию", () => {
  const r = role("r", { folders: { house: { cam: "MON" } }, own: "FULL" });
  expect(roleLevel(ref, r, place, "FORBID")).toMatchObject({ level: "FORBID", source: { from: "exception" } });
  expect(roleLevel(ref, r, place, undefined)).toMatchObject({
    level: "MON",
    source: { from: "folders", folders: ["house"], via: "hall" },
  });
  expect(roleLevel(ref, role("r", { own: "FULL" }), place, undefined).source).toEqual({ from: "default" });
  expect(roleLevel(ref, role("r", {}), place, undefined).level).toBe("FORBID");
});

test("живое видео из одной папки и архив из другой складываются", () => {
  const r = role("r", { folders: { hall: { cam: "MON" }, gate: { cam: "ONLY_ARCHIVE" } } });
  expect(roleLevel(ref, r, place, undefined)).toMatchObject({
    level: "ARCHIVE",
    source: { folders: ["hall", "gate"] },
  });
  expect(join(ref, ["FULL", "MON"])).toBe("FULL");
});

test("пользователь: роли свои и групп, без истёкших; выключенный не видит ничего", () => {
  const roles = [role("a", { own: "MON" }), role("b", { own: "FULL" })].map((r) => roleLevel(ref, r, place, undefined));
  const group = { memberIds: ["u"], roleIds: ["b"], rolesUntil: "2026-01-01" } as UserGroup;
  const level = (u: AccessUser, today: string) => userLevel(ref, u, [group], roles, today).level;
  expect(level(user({ roleIds: ["a"] }), "2025-12-31")).toBe("FULL");
  expect(level(user({ roleIds: ["a"] }), "2026-01-02")).toBe("MON");
  expect(level(user({ roleIds: ["a"], enabled: false }), "2025-12-31")).toBe("FORBID");
  expect(sees(ref, "FORBID")).toBe(false);
});

test("администратор — раньше остальных ролей", () => {
  const roles = [role("a", { own: "MON" }), role("adm", { unr: true })].map((r) => roleLevel(ref, r, place, undefined));
  expect(userLevel(ref, user({ roleIds: ["a", "adm"] }), [], roles, "2026-01-01")).toMatchObject({
    level: "FULL",
    by: "unrestricted",
  });
});
