import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { useAccess } from "./AccessProvider";
import { EndDate } from "./Controls";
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
  const { can } = useSystem();
  const { state, change } = useAccess();
  const [taking, setTaking] = useState<string | null>(null);
  const write = can("applyAccess");
  const put = (id: string, on: boolean) => patchGroups(group.id, (g) => ({ roleIds: toggle(g.roleIds, id, on) }));
  return (
    <>
      <Warnings group={group} />
      <Card
        title={t("access.groupRolesCount", { n: group.roleIds.length })}
        head={
          write && <AddRole taken={group.roleIds} label={t("access.addRole")} onPick={(id) => change(put(id, true))} />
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
      <Card title={t("access.term")}>
        <label>{t("access.groupUntil")}</label>{" "}
        <EndDate
          label={t("access.groupUntil")}
          value={group.rolesUntil}
          disabled={!write}
          onChange={(rolesUntil) => change(patchGroups(group.id, () => ({ rolesUntil })))}
        />
        <p className="acc-hint">{t("access.groupTermHint")}</p>
      </Card>
      {taking && (
        <Confirm
          title={t("access.takeFromGroupAsk")}
          action={t("access.take")}
          onClose={() => setTaking(null)}
          onConfirm={() => change(put(taking, false))}
        >
          <p>
            {t("access.takeFromGroupNote", {
              role: roleOf(state, taking)?.name ?? taking,
              group: group.name,
              n: group.memberIds.length,
            })}
          </p>
          <Loss of={put(taking, false)} />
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
