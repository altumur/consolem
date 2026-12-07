import type { ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { emailProblem } from "./checks";
import { EndDate, Labeled, SwitchLine, TextField } from "./Controls";
import { addMembers, assign, patchUsers, removeMembers, setRoleEnd, unassign } from "./edits";
import { catalogOf, groupsOf, roleOf, type User } from "./model";
import { Card } from "./Page";
import {
  activeRoles,
  allRoleIds,
  canSignIn,
  isActive,
  isAdmin,
  isPast,
  isSoon,
  isStale,
  roleEnd,
  roleSources,
} from "./people";
import { supervision } from "./plan";
import { AddRole, EndChip, GroupRoles, GroupSource, GroupTerm, NodeLink, Via } from "./UserParts";
import { useAccessReference, useAgo, useDate, useWords } from "./useWords";

/** Пользователь, «Учётная запись». Себя выключить и свои роли менять нельзя. */
export function UserAccount({ user }: { user: User }) {
  const { feature } = useSystem();
  return (
    <>
      <Warnings user={user} />
      <Account user={user} />
      {feature("accessSessions") && <Sessions user={user} />}
      <Roles user={user} />
      <Groups user={user} />
    </>
  );
}

function Warnings({ user }: { user: User }) {
  const t = useT();
  const ago = useAgo();
  const date = useDate();
  const { state, server, today, admin } = useAccess();
  const { staleDays, expiringSoonDays } = useAccessReference();
  const list: [string, boolean][] = [];
  const add = (text: string, bad = false) => list.push([text, bad]);
  const end = user.expiresDate;
  const over = allRoleIds(state, user).filter((id) => isPast(roleEnd(state, user, id), today));
  if (!admin && isAdmin(server, user, today)) add(t("access.warn.admin"), true);
  if (!user.enabled) add(t("access.warn.off"));
  else if (end && isPast(end, today)) add(t("access.warn.expired", { date: date(end) }), true);
  else if (!activeRoles(state, user, today).length)
    add(t(over.length ? "access.warn.rolesOver" : "access.warn.noRoles"), true);
  else if (!canSignIn(state, user, today)) add(t("access.warn.noLogin"), true);
  if (isActive(user, today) && end && isSoon(end, today, expiringSoonDays))
    add(t("access.warn.soon", { date: date(end) }));
  if (user.enabled && isStale(user, today, staleDays))
    add(t(user.lastLoginDate ? "access.warn.stale" : "access.warn.staleNever", { when: ago(user.lastLoginDate) }));
  return list.map(([text, bad]) => (
    <div key={text} className={bad ? "nt err" : "nt"}>
      {text}
    </div>
  ));
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return <Labeled label={label}>{(id) => <input id={id} type="text" value={value} readOnly disabled />}</Labeled>;
}
function Account({ user }: { user: User }) {
  const t = useT();
  const ago = useAgo();
  const date = useDate();
  const { can } = useSystem();
  const { state, myId, change } = useAccess();
  const write = can("applyAccess");
  const me = user.id === myId;
  const catalog = user.catalogId ? (catalogOf(state, user.catalogId)?.name ?? user.catalogId) : null;
  const patch = (fields: Partial<User>) => change(patchUsers(user.id, () => fields));
  const badEmail = emailProblem(user.email);
  return (
    <Card title={t("access.account")}>
      <div className="g acc-g3">
        <ReadOnly label={t("access.login")} value={user.login} />
        <TextField
          label={t("access.name")}
          value={user.name}
          disabled={!write || !!catalog}
          onChange={(name) => patch({ name })}
        />
        <TextField
          label={t("access.email")}
          value={user.email}
          error={badEmail && t(badEmail)}
          disabled={!write || !!catalog}
          onChange={(email) => patch({ email })}
        />
        <ReadOnly label={t("access.source")} value={catalog ? `LDAP · ${catalog}` : t("access.localAccount")} />
        <ReadOnly
          label={t("access.lastLogin")}
          value={user.lastLoginDate ? `${date(user.lastLoginDate)} · ${ago(user.lastLoginDate)}` : t("access.never")}
        />
        <div>
          <label>{t("access.accountUntil")}</label>
          <EndDate
            label={t("access.accountUntil")}
            value={user.expiresDate}
            disabled={!write || me}
            onChange={(expiresDate) => patch({ expiresDate })}
          />
        </div>
      </div>
      {catalog && <p className="acc-hint">{t("access.fromCatalogNote", { name: catalog })}</p>}
      <SwitchLine
        on={user.enabled}
        label={t("access.enabled")}
        disabled={!write || me}
        note={me && t("access.notYourselfOff")}
        onChange={(enabled) => patch({ enabled })}
      >
        {t(user.enabled ? "access.enabled" : "access.disabled")}
      </SwitchLine>
      {user.password ? (
        <div className="nt">{t("access.password.pending")}</div>
      ) : (
        !catalog && user.hasPassword === false && <div className="nt err">{t("access.password.none")}</div>
      )}
    </Card>
  );
}

const MAX_SESSIONS = 99;
export const sessionCount = (text: string) => Math.min(MAX_SESSIONS, Math.max(0, Math.round(Number(text) || 0)));
function Sessions({ user }: { user: User }) {
  const t = useT();
  const { can } = useSystem();
  const { change } = useAccess();
  const field = (key: "webSessions" | "mobileSessions", label: string) => (
    <TextField
      type="number"
      min={0}
      max={MAX_SESSIONS}
      label={label}
      value={String(user[key])}
      disabled={!can("applyAccess")}
      onChange={(v) => change(patchUsers(user.id, () => ({ [key]: sessionCount(v) })))}
    />
  );
  return (
    <Card title={t("access.sessions")}>
      <p className="acc-hint">{t("access.sessionsHint")}</p>
      <div className="g">
        {field("webSessions", t("access.sessionsWeb"))}
        {field("mobileSessions", t("access.sessionsMobile"))}
      </div>
    </Card>
  );
}

function Section({
  title,
  add,
  empty,
  head,
  children,
}: {
  title: string;
  add: ReactNode;
  empty: string | false;
  head: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card title={title} head={add}>
      {empty ? (
        <p className="sub">{empty}</p>
      ) : (
        <table className="acc-tbl">
          <thead>{head}</thead>
          <tbody>{children}</tbody>
        </table>
      )}
    </Card>
  );
}

function Roles({ user }: { user: User }) {
  const t = useT();
  const words = useWords();
  const { can } = useSystem();
  const { state, myId, change } = useAccess();
  const write = can("applyAccess") && user.id !== myId;
  const list = roleSources(state, user);
  const give = (id: string) => {
    // Пароль задал не администратор — сервер откажет назначить такого администратором
    if (roleOf(state, id)?.global.unr && user.passwordByAdmin === false && !user.password)
      toast(t("access.password.notAdmin"));
    change(assign(user.id, id));
  };
  return (
    <Section
      title={t("access.roles")}
      add={write && <AddRole taken={user.roleIds} label={t("access.giveRole")} onPick={give} />}
      empty={!list.length && t("access.noRolesYet")}
      head={
        <tr>
          <th>{t("access.role")}</th>
          <th>{t("access.from")}</th>
          <th>{t("access.functions")}</th>
          <th>{t("access.scheduleAndBoss")}</th>
          <th>{t("access.roleUntil")}</th>
          <th />
        </tr>
      }
    >
      {list.map((source) => {
        const role = roleOf(state, source.roleId);
        if (!role) return null;
        const end = roleEnd(state, user, role.id);
        const boss = role.supervision.roleId && roleOf(state, role.supervision.roleId)?.name;
        return (
          <tr key={role.id}>
            <td>
              <NodeLink node={`role:${role.id}`}>{role.name}</NodeLink> <EndChip end={end} />
            </td>
            <td className="sub">
              <Via source={source} />
            </td>
            <td className="sub">{words.rights(role)}</td>
            <td className="sub">
              {[words.schedule?.(role.loginSchedule), boss && supervision(role, boss, words)]
                .filter(Boolean)
                .join(" · ")}
            </td>
            <td>
              <EndDate
                label={t("access.roleUntil")}
                value={source.via ? end : (user.roleUntil[role.id] ?? null)}
                disabled={!write || !!source.via}
                quick
                onChange={(date) => change(setRoleEnd(user.id, role.id, date))}
              />
            </td>
            <td style={{ textAlign: "end" }}>
              {write && !source.via && (
                <Button small onClick={() => change(unassign(user.id, role.id))}>
                  {t("access.take")}
                </Button>
              )}
            </td>
          </tr>
        );
      })}
    </Section>
  );
}

function Groups({ user }: { user: User }) {
  const t = useT();
  const { can } = useSystem();
  const { state, myId, change } = useAccess();
  const write = can("applyAccess") && user.id !== myId;
  const mine = groupsOf(state, user.id);
  const free = state.groups.filter((g) => !g.source && !mine.includes(g));
  return (
    <Section
      title={t("access.groups")}
      add={
        write && (
          <select
            style={{ width: "auto", minWidth: 220 }}
            aria-label={t("access.joinGroup")}
            value=""
            onChange={(e) => change(addMembers(e.target.value, [user.id]))}
          >
            <option value="">{t("access.joinGroup")}</option>
            {free.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        )
      }
      empty={!mine.length && t("access.noGroupsYet")}
      head={
        <tr>
          <th>{t("access.group")}</th>
          <th>{t("access.composition")}</th>
          <th>{t("access.groupRoles")}</th>
          <th>{t("access.term")}</th>
          <th />
        </tr>
      }
    >
      {mine.map((g) => (
        <tr key={g.id}>
          <td>
            <NodeLink node={`ug:${g.id}`}>{g.name}</NodeLink>
          </td>
          <td>
            <GroupSource group={g} />
          </td>
          <td>
            <GroupRoles group={g} />
          </td>
          <td>
            <GroupTerm group={g} />
          </td>
          <td style={{ textAlign: "end" }}>
            <Button
              small
              disabled={!write || !!g.source}
              title={g.source ? t("access.catalogMembers") : undefined}
              onClick={() => change(removeMembers(g.id, [user.id]))}
            >
              {t("access.exclude")}
            </Button>
          </td>
        </tr>
      ))}
    </Section>
  );
}
