import { useT } from "../../core/i18n/I18n";
import type { CatalogEntry } from "../../core/api/gen/contract.schemas";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { nameProblem } from "./checks";
import { TextField } from "./Controls";
import { connectGroup, newGroup, toggle } from "./edits";
import { roleOf, type Catalog } from "./model";
import { isPast } from "./people";
import { RolePicks } from "./RolePicks";
import { useKept, Wizard } from "./Wizard";

const SHOWN = 10;
/** «Подключить группу каталога»: кто попадёт и какие роли получит. */
export function ConnectGroup({
  catalog,
  entry,
  onClose,
}: {
  catalog: Catalog;
  entry: CatalogEntry;
  onClose: () => void;
}) {
  const t = useT();
  const { state, today, change } = useAccess();
  const short = catalog.name.split(".")[0]?.toUpperCase() ?? "";
  const form = useKept(`connect:${catalog.id}:${entry.dn}`, {
    step: 0,
    name: `${short}\\${entry.name}`,
    roleIds: [] as string[],
    until: "",
  });
  const { step, name, roleIds, until } = form.value;
  const known = new Set(state.users.map((u) => u.login.toLowerCase()));
  const have = entry.logins.filter((l) => known.has(l.toLowerCase())).length;
  const problem = nameProblem(state.groups, name);
  const why = problem && t(problem === "access.nameTaken" ? "access.groupTaken" : problem);
  const past = isPast(until, today);
  const close = () => {
    form.drop();
    onClose();
  };
  const done = () => {
    const group = newGroup({
      name: name.trim(),
      roleIds,
      rolesUntil: until || null,
      source: {
        catalogId: catalog.id,
        dn: entry.dn,
        kind: entry.kind,
        status: "ok",
        at: new Date().toISOString(),
        message: "",
      },
    });
    if (!change(connectGroup(group, entry.logins, today))) return;
    close();
    toast(t("access.groupConnected", { name: group.name, n: entry.logins.length }));
  };
  return (
    <Wizard
      title={t("access.connectGroup")}
      at={step}
      onStep={(to) => form.put({ step: to })}
      sum={t("access.connectSum", { n: entry.logins.length, roles: roleIds.length })}
      action={t("access.toDraft")}
      dirty={form.dirty}
      onDone={done}
      onCancel={close}
      onClose={onClose}
      steps={[
        {
          id: "who",
          label: t("access.whoJoins"),
          why,
          body: (
            <>
              <p className="acc-hint">
                {entry.dn} · {catalog.name}
              </p>
              <TextField
                label={t("access.groupName")}
                value={name}
                error={why}
                onChange={(v) => form.put({ name: v })}
              />
              <p>{t("access.joinCount", { n: entry.logins.length, have, made: entry.logins.length - have })}</p>
              <div className="acc-ulist">
                {entry.logins.slice(0, SHOWN).map((login) => {
                  const old = known.has(login.toLowerCase());
                  return (
                    <div key={login} className="acc-chk">
                      {login}{" "}
                      <span className={old ? "acc-chip sm" : "acc-chip sm on"}>
                        {t(old ? "access.existsLower" : "access.newLower")}
                      </span>
                    </div>
                  );
                })}
                {entry.logins.length > SHOWN && (
                  <p className="sub">{t("access.more", { n: entry.logins.length - SHOWN })}</p>
                )}
              </div>
              {have < entry.logins.length && <p className="acc-hint">{t("access.madeHint")}</p>}
            </>
          ),
        },
        {
          id: "roles",
          label: t("access.groupRoles"),
          why: past ? t("access.datePast") : null,
          body: (
            <>
              <RolePicks value={roleIds} onToggle={(id, on) => form.put({ roleIds: toggle(roleIds, id, on) })} />
              {roleIds.some((id) => roleOf(state, id)?.global.unr) && (
                <div className="nt err">{t("access.warn.groupMakesAdmins")}</div>
              )}
              {!roleIds.length && <div className="nt">{t("access.warn.noRolesPicked")}</div>}
              <TextField
                type="date"
                label={t("access.rolesUntilEmpty")}
                value={until}
                onChange={(v) => form.put({ until: v })}
              />
            </>
          ),
        },
      ]}
    />
  );
}
