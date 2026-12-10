import { useId, useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { Loss } from "./Delete";
import { patchGroups, toggle } from "./edits";
import { roleOf, type UserGroup } from "./model";
import { Card } from "./Page";
import { isPast } from "./people";
import { AddRole, NodeLink } from "./UserParts";
import { useDate, useWords } from "./useWords";

/** Группа, «Роли»: их получают все участники. */
export function GroupRolesTab({ group }: { group: UserGroup }) {
  const t = useT();
  const words = useWords();
  const { can, feature } = useSystem();
  const { state, change } = useAccess();
  const [taking, setTaking] = useState<string | null>(null);
  const until = useId();
  const write = can("applyAccess");
  const edit = (id: string, on: boolean) => patchGroups(group.id, (g) => ({ roleIds: toggle(g.roleIds, id, on) }));
  const put = (id: string, on: boolean) => {
    const values = { role: roleOf(state, id)?.name ?? id, group: group.name };
    if (change(edit(id, on))) toast(t(on ? "access.groupRoleAdded" : "access.groupRoleTaken", values));
  };
  return (
    <>
      <Warnings group={group} />
      <Card
        title={t("access.groupRolesCount", { n: group.roleIds.length })}
        head={
          write && <AddRole taken={group.roleIds} label={t("access.addGroupRole")} onPick={(id) => put(id, true)} />
        }
      >
        {group.roleIds.length ? (
          <table className="acc-tbl">
            <thead>
              <tr>
                <th>{t("access.role")}</th>
                <th>{t("access.functions")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {group.roleIds.map((id) => {
                const role = roleOf(state, id);
                return (
                  <tr key={id}>
                    <td>
                      <NodeLink node={`role:${id}`}>{role?.name ?? id}</NodeLink>
                    </td>
                    <td className="sub">{role && words.rights(role)}</td>
                    <td style={{ textAlign: "end" }}>
                      {write && (
                        <Button small onClick={() => setTaking(id)}>
                          {t("access.take")}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="sub">{t("access.noRolesYet")}</p>
        )}
      </Card>
      {/* Система без сроков назначений (с 0.77.0): срока группы нет */}
      {feature("accessRoleUntil") && (
        <Card title={t("access.term")}>
          <div className="acc-wz-f">
            <label htmlFor={until}>{t("access.groupUntil")}</label>
            <div className="acc-pwd">
              <input
                id={until}
                type="date"
                className="acc-date"
                style={{ width: 200 }}
                value={group.rolesUntil ?? ""}
                disabled={!write}
                onChange={(e) => change(patchGroups(group.id, () => ({ rolesUntil: e.target.value || null })))}
              />
              <span className="sub" style={{ alignSelf: "center" }}>
                {t("access.emptyIsForever")}
              </span>
            </div>
          </div>
          <p className="acc-hint" style={{ margin: 0 }}>
            {t("access.groupTermHint")}
          </p>
        </Card>
      )}
      {taking && (
        <Confirm
          title={t("access.takeFromGroupAsk")}
          action={t("access.take")}
          onClose={() => setTaking(null)}
          onConfirm={() => put(taking, false)}
        >
          <p>
            {t("access.takeFromGroupNote", {
              role: roleOf(state, taking)?.name ?? taking,
              group: group.name,
              n: group.memberIds.length,
            })}
          </p>
          <Loss of={edit(taking, false)} />
        </Confirm>
      )}
    </>
  );
}

function Warnings({ group }: { group: UserGroup }) {
  const t = useT();
  const date = useDate();
  const { state, today, admin } = useAccess();
  const unr = group.roleIds.some((id) => roleOf(state, id)?.global.unr);
  const end = group.rolesUntil;
  const list = [
    unr && !admin && t("access.warn.groupAdmin"),
    !group.roleIds.length && t("access.warn.groupNoRoles"),
    group.roleIds.length > 0 && end && isPast(end, today) && t("access.warn.groupExpired", { date: date(end) }),
    unr && group.source && t("access.warn.groupMakesAdmins"),
  ];
  return list.map(
    (text) =>
      text && (
        <div key={text} className="nt err">
          {text}
        </div>
      ),
  );
}
