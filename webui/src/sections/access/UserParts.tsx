import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { useAccess } from "./AccessProvider";
import { catalogOf, groupOf, roleOf, type User, type UserGroup } from "./model";
import { isActive, isPast, isSoon, roleEnd, roleSources, type RoleSource } from "./people";
import { useGo } from "./useGo";
import { useAccessReference, useDate } from "./useWords";

export function NodeLink({ node, tab, children }: { node: string; tab?: string; children: ReactNode }) {
  const go = useGo();
  return (
    <button
      type="button"
      className="lk"
      onClick={(e) => {
        e.stopPropagation();
        go(node, tab);
      }}
    >
      {children}
    </button>
  );
}

export function UserState({ user }: { user: User }) {
  const t = useT();
  const date = useDate();
  const { today } = useAccess();
  const { expiringSoonDays } = useAccessReference();
  const end = user.expiresDate;
  if (!user.enabled) return <span className="bd off">{t("access.userOff")}</span>;
  if (end && isPast(end, today)) return <span className="bd off">{t("access.expiredOn", { date: date(end) })}</span>;
  if (end && isSoon(end, today, expiringSoonDays))
    return <span className="bd">{t("access.until", { date: date(end) })}</span>;
  return <span className="bd">{t("access.userOn")}</span>;
}

export function LdapChip({ user }: { user: User }) {
  const { state } = useAccess();
  if (!user.catalogId) return null;
  return (
    <span className="acc-chip sm" title={catalogOf(state, user.catalogId)?.name}>
      {"LDAP"}
    </span>
  );
}

/** Роли человека: срок и группа, от которой роль. */
export function RoleChips({ user }: { user: User }) {
  const t = useT();
  const date = useDate();
  const { state, today } = useAccess();
  const { expiringSoonDays } = useAccessReference();
  const list = roleSources(state, user);
  if (!list.length) return <span className="sub">{t("access.noRolesNoLogin")}</span>;
  return list.map(({ roleId, via }) => {
    const end = roleEnd(state, user, roleId);
    const past = isPast(end, today);
    const tone = past ? " exp" : isSoon(end, today, expiringSoonDays) ? " warn" : "";
    return (
      <span key={roleId}>
        <span className={`acc-chip${tone}`}>
          <NodeLink node={`role:${roleId}`}>{roleOf(state, roleId)?.name ?? roleId}</NodeLink>
          {end && <small> {past ? t("access.expired") : t("access.until", { date: date(end) })}</small>}
        </span>
        {via && <span className="acc-chip sm grp">{groupOf(state, via)?.name}</span>}
      </span>
    );
  });
}
export function EndChip({ end }: { end: string | null }) {
  const t = useT();
  const { today } = useAccess();
  const { expiringSoonDays } = useAccessReference();
  if (isPast(end, today)) return <span className="acc-chip exp sm">{t("access.termOver")}</span>;
  if (isSoon(end, today, expiringSoonDays)) return <span className="acc-chip warn sm">{t("access.termSoon")}</span>;
  return null;
}

/** Откуда роль: напрямую, через группу или и то и другое. */
export function Via({ source }: { source: RoleSource }) {
  const t = useT();
  const { state } = useAccess();
  const groups = [...(source.via ? [source.via] : []), ...source.alsoVia];
  const links = groups.map((id, i) => (
    <span key={id}>
      {i > 0 && ", "}
      <NodeLink node={`ug:${id}`}>{groupOf(state, id)?.name}</NodeLink>
    </span>
  ));
  if (!source.via)
    return (
      <>
        {t("access.direct")} {groups.length > 0 && <>· {t("access.alsoVia", { n: groups.length })} </>}
        {links}
      </>
    );
  return (
    <>
      {t("access.via", { n: groups.length })} {links}
    </>
  );
}

export function GroupSource({ group }: { group: UserGroup }) {
  const t = useT();
  return group.source ? (
    <span className="acc-chip sm acc-src cat" title={group.source.dn}>
      {t("access.catalogLower")}
    </span>
  ) : (
    <span className="acc-chip sm acc-src man">{t("access.manual")}</span>
  );
}
export function GroupRoles({ group }: { group: UserGroup }) {
  const t = useT();
  const { state } = useAccess();
  if (!group.roleIds.length) return <span className="acc-bad">{t("access.no")}</span>;
  return group.roleIds.map((id) => (
    <span key={id} className="acc-chip sm">
      {roleOf(state, id)?.name ?? id}
    </span>
  ));
}
export function GroupTerm({ group }: { group: UserGroup }) {
  const t = useT();
  const date = useDate();
  const { today } = useAccess();
  const end = group.rolesUntil;
  if (!group.roleIds.length) return <span className="sub">—</span>;
  if (!end) return <span className="sub">{t("access.forever")}</span>;
  return isPast(end, today) ? (
    <span className="acc-bad">{t("access.endedOn", { date: date(end) })}</span>
  ) : (
    t("access.until", { date: date(end) })
  );
}
/** Роль, которую из списка дать может только администратор, — встроенная. */
export function AddRole({
  taken,
  label,
  onPick,
}: {
  taken: readonly string[];
  label: string;
  onPick: (id: string) => void;
}) {
  const { state, admin } = useAccess();
  return (
    <select
      style={{ width: "auto", minWidth: 220 }}
      aria-label={label}
      value=""
      onChange={(e) => onPick(e.target.value)}
    >
      <option value="">{label}</option>
      {state.roles
        .filter((r) => !taken.includes(r.id) && (!r.global.unr || admin))
        .map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
    </select>
  );
}

// ── Выбор строк ──
export type Ids = ReadonlySet<string>;
/** Выбранные: те, кого уже нельзя выбрать, из выбора выпадают. */
export function useSelection(selectable: readonly { id: string }[]) {
  const [picked, setPicked] = useState<Ids>(new Set());
  const ids = new Set(selectable.map((x) => x.id).filter((id) => picked.has(id)));
  return { ids, set: setPicked, clear: () => setPicked(new Set()) };
}
export type Selection = ReturnType<typeof useSelection>;

export function PickAll({ page, selection }: { page: readonly { id: string }[]; selection: Selection }) {
  const t = useT();
  const n = page.filter((x) => selection.ids.has(x.id)).length;
  return (
    <th className="acc-ck">
      <input
        type="checkbox"
        aria-label={t("access.pickPage")}
        title={t("access.pickPage")}
        checked={n > 0 && n === page.length}
        ref={(el) => {
          if (el) el.indeterminate = n > 0 && n < page.length;
        }}
        onChange={(e) => {
          const on = e.target.checked;
          const next = new Set(selection.ids);
          for (const { id } of page)
            if (on) next.add(id);
            else next.delete(id);
          selection.set(next);
        }}
      />
    </th>
  );
}
export function PickOne({
  user,
  selection,
  disabled = false,
}: {
  user: User;
  selection: Selection;
  disabled?: boolean;
}) {
  const t = useT();
  return (
    <td className="acc-ck" onClick={(e) => e.stopPropagation()}>
      <input
        type="checkbox"
        className="acc-rowchk"
        aria-label={t("access.pickUser", { login: user.login })}
        title={disabled ? t("access.notYourself") : undefined}
        disabled={disabled}
        checked={selection.ids.has(user.id)}
        onChange={(e) => {
          const next = new Set(selection.ids);
          if (e.target.checked) next.add(user.id);
          else next.delete(user.id);
          selection.set(next);
        }}
      />
    </td>
  );
}
/** Сколько выбрано и что с выбранными сделать. */
export function PickBar({
  found,
  selection,
  children,
}: {
  found: readonly User[];
  selection: Selection;
  children: ReactNode;
}) {
  const t = useT();
  const n = selection.ids.size;
  const shown = new Set(found.map((u) => u.id));
  const hidden = [...selection.ids].filter((id) => !shown.has(id)).length;
  return (
    <div className="acc-bulk" role="toolbar" aria-label={t("access.bulk")}>
      <div className="l">
        <span className="cnt">
          {n ? t("access.picked", { n }) : t("access.pickedNone")}
          {hidden > 0 && <span className="sub"> · {t("access.pickedHidden", { n: hidden })}</span>}
        </span>
        {found.some((u) => !selection.ids.has(u.id)) && (
          <Button small onClick={() => selection.set(new Set([...selection.ids, ...shown]))}>
            {t("access.pickFound", { n: found.length })}
          </Button>
        )}
        {n > 0 && (
          <Button small onClick={selection.clear}>
            {t("access.pickNone")}
          </Button>
        )}
      </div>
      <div className="r">{children}</div>
    </div>
  );
}
/** Строка списка людей. */
export const rowClass = (user: User, today: string, selection?: Selection, more = "") =>
  [more, !isActive(user, today) && "off", selection?.ids.has(user.id) && "sel"].filter(Boolean).join(" ");
