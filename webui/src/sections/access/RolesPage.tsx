import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { useAccess } from "./AccessProvider";
import { pairs } from "./changes";
import { List } from "./List";
import { Card, ListPage } from "./Page";
import { activeHolders, isEmptyRole } from "./people";
import { RoleWizard } from "./RoleWizard";
import { PAGE_SIZES } from "../../ui/pages";
import { useGo } from "./useGo";
import { useWords } from "./useWords";

export function RolesPage() {
  const t = useT();
  const go = useGo();
  const words = useWords();
  const { state, server, today, isMine } = useAccess();
  const { added, changed } = pairs(server.roles, state.roles);
  const edited = new Set([...added, ...changed.map((c) => c.to)].map((r) => r.id));
  return (
    <ListPage at="roles" actions={<RoleActions />}>
      {!state.roles.some((r) => !r.global.unr) && <div className="nt">{t("access.noRolesButAdmin")}</div>}
      <Card title={t("access.roles")}>
        <List
          items={state.roles}
          text={(r) => [r.name, r.comment]}
          placeholder={t("access.findRole")}
          search={state.roles.length > PAGE_SIZES[0]}
          empty={t("common.nothing")}
          head={() => (
            <tr>
              <th>{t("access.role")}</th>
              <th>{t("access.activeUsers")}</th>
              <th>{t("access.functions")}</th>
            </tr>
          )}
          row={(r) => {
            const people = activeHolders(state, r.id, today).map((u) => u.login);
            return (
              <tr key={r.id} className="click" onClick={() => go(`role:${r.id}`)}>
                <td>
                  <button type="button" className="lk">
                    {r.name}
                  </button>
                  {isMine(r.id) && <span className="sub"> · {t("access.mineRole")}</span>}
                  {edited.has(r.id) && <span className="acc-mod"> ●</span>}
                  <span className="acc-cmt">{r.comment}</span>
                </td>
                <td className={people.length ? "" : "acc-em"}>
                  {!people.length
                    ? t("access.nobody")
                    : people.length > 4
                      ? t("access.andMore", { list: people.slice(0, 4).join(", "), n: people.length - 4 })
                      : people.join(", ")}
                </td>
                <td className={isEmptyRole(r) || r.global.unr ? "acc-em" : ""}>{words.rights(r)}</td>
              </tr>
            );
          }}
        />
      </Card>
    </ListPage>
  );
}

/** «Сравнить роли» и «Новая роль». */
export function RoleActions({ roleId }: { roleId?: string }) {
  const t = useT();
  const go = useGo();
  const { can } = useSystem();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Button small onClick={() => go("cmp", roleId)}>
        {t("access.compare")}
      </Button>
      {can("applyAccess") && (
        <Button small primary onClick={() => setAdding(true)}>
          {t("access.newRole")}
        </Button>
      )}
      {adding && <RoleWizard onClose={() => setAdding(false)} />}
    </>
  );
}
