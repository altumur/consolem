import { useDomainChoice } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { nameProblem } from "./checks";
import { Labeled, TextField } from "./Controls";
import { addRole, addUser, assign, patchGroups, toggle, together } from "./edits";
import { groupOf, type AccessRole } from "./model";
import { isPast, letsIn } from "./people";
import { baseRights, wizardFolders } from "./roleBase";
import { Supervision } from "./RoleFunctions";
import { RoleWizardRights } from "./RoleWizardRights";
import { NO_ONE, RoleWizardWho, type Who } from "./RoleWizardWho";
import { useGo } from "./useGo";
import { useAccessReference, useLabel, useWords } from "./useWords";
import { userOfForm, useUserProblem } from "./UserWizard";
import { useKept, Wizard } from "./Wizard";

/** «Новая роль»: что роль даёт → кому → проверка. Всё идёт в черновик. */
export function RoleWizard({ onClose }: { onClose: () => void }) {
  const t = useT();
  const go = useGo();
  const domain = useDomainChoice();
  const userProblem = useUserProblem();
  const reference = useAccessReference();
  const { state, world, today, change } = useAccess();
  const shown = new Set(wizardFolders(world.folders, domain).map((f) => f.id));
  const rightsOf = (base: string) => baseRights(state, reference, base, shown);
  const form = useKept("role", { step: 0, base: "", role: rightsOf(""), who: NO_ONE });
  const { step, base, role, who } = form.value;
  const put = (patch: Partial<AccessRole>) => form.put({ role: { ...role, ...patch } });
  const problem = nameProblem(state.roles, role.name);
  const why = problem && t(problem === "access.nameTaken" ? "access.roleTaken" : problem);
  const whoWhy = () => {
    if (who.mode === "pick" && !who.groupIds.length && !who.userIds.length) return t("access.pickSomeone");
    if (who.mode !== "none" && isPast(who.until, today)) return t("access.datePast");
    return who.mode === "new" ? userProblem(who.user) : null;
  };
  const close = () => {
    form.drop();
    onClose();
  };
  const done = () => {
    const made = { ...role, name: role.name.trim(), comment: role.comment.trim() };
    if (!change(together(addRole(made), give(made.id, who, today)))) return;
    close();
    toast(t("access.roleAdded", { name: made.name }));
    go(`role:${made.id}`, "global");
  };
  return (
    <Wizard
      title={t("access.newRole")}
      at={step}
      onStep={(to) => form.put({ step: to })}
      sum={role.name && t("access.roleTitle", { name: role.name.trim() })}
      action={t("access.toDraft")}
      dirty={form.dirty}
      onDone={done}
      onCancel={close}
      onClose={() => {
        // Пароль закрытое окно не хранит
        if (form.dirty) form.put({ who: { ...who, user: { ...who.user, password: "" } } });
        onClose();
      }}
      steps={[
        {
          id: "role",
          label: t("access.role"),
          why,
          body: (
            <RoleStep
              role={role}
              base={base}
              error={problem === "access.nameTaken" ? why : null}
              onChange={put}
              // Имя, которое уже ввели, остаётся
              onBase={(next) => form.put({ base: next, role: { ...rightsOf(next), id: role.id, name: role.name } })}
            />
          ),
        },
        {
          id: "rights",
          label: t("access.rights"),
          body: <RoleWizardRights role={role} fromRole={base.startsWith("role:")} onChange={put} />,
        },
        {
          id: "who",
          label: t("access.toWhom"),
          why: whoWhy(),
          body: <RoleWizardWho value={who} base={base} onChange={(patch) => form.put({ who: { ...who, ...patch } })} />,
        },
        { id: "end", label: t("access.review"), body: <Review role={role} who={who} /> },
      ]}
    />
  );
}

/** Назначить новую роль выбранным. */
function give(roleId: string, who: Who, today: string) {
  const ends = who.until ? { [roleId]: who.until } : {};
  if (who.mode === "new") return addUser(userOfForm(who.user, today, { roleIds: [roleId], roleUntil: ends }));
  if (who.mode === "none") return together();
  return together(
    assign(who.userIds, roleId, who.until || null),
    patchGroups(who.groupIds, (g) => ({ roleIds: toggle(g.roleIds, roleId, true) })),
  );
}

interface StepProps {
  role: AccessRole;
  base: string;
  error: string | null;
  onChange: (patch: Partial<AccessRole>) => void;
  onBase: (base: string) => void;
}
function RoleStep({ role, base, error, onChange, onBase }: StepProps) {
  const t = useT();
  const label = useLabel();
  const { feature } = useSystem();
  const { roleTemplates, loginSchedules } = useAccessReference();
  const { state } = useAccess();
  return (
    <>
      <div className="acc-wz-f">
        <TextField
          label={t("access.roleName")}
          value={role.name}
          error={error}
          placeholder={t("access.roleNameHint")}
          onChange={(name) => onChange({ name })}
        />
      </div>
      <Labeled label={t("access.basedOn")}>
        {(id) => (
          <select id={id} value={base} onChange={(e) => onBase(e.target.value)}>
            <option value="">{t("access.blankRole")}</option>
            <optgroup label={t("access.templates")}>
              {roleTemplates.map((x) => (
                <option key={x.id} value={`tpl:${x.id}`}>
                  {label("template", x.id)}
                </option>
              ))}
            </optgroup>
            <optgroup label={t("access.existingRoles")}>
              {state.roles.map((r) => (
                <option key={r.id} value={`role:${r.id}`}>
                  {r.name}
                </option>
              ))}
            </optgroup>
          </select>
        )}
      </Labeled>
      <p className="acc-hint">{t("access.basedOnHint")}</p>
      <div className="acc-wz-f">
        <TextField label={t("access.comment")} value={role.comment} onChange={(comment) => onChange({ comment })} />
      </div>
      {feature("accessLoginSchedule") && (
        <>
          <Labeled label={t("access.loginSchedule")}>
            {(id) => (
              <select
                id={id}
                value={role.loginSchedule}
                onChange={(e) => onChange({ loginSchedule: Number(e.target.value) })}
              >
                {loginSchedules.map((code) => (
                  <option key={code} value={code}>
                    {label("schedule", String(code))}
                  </option>
                ))}
              </select>
            )}
          </Labeled>
          <p className="acc-hint">{t("access.loginScheduleHint")}</p>
        </>
      )}
      {feature("accessSupervision") && (
        <>
          <Supervision role={role} locked={false} onChange={(supervision) => onChange({ supervision })} />
          <p className="acc-hint">{t("access.supervisionHint")}</p>
        </>
      )}
    </>
  );
}

function Review({ role, who }: { role: AccessRole; who: Who }) {
  const t = useT();
  const words = useWords();
  const { state } = useAccess();
  const groups = who.groupIds.map((id) => `«${groupOf(state, id)?.name ?? id}»`).join(", ");
  const logins = state.users.filter((u) => who.userIds.includes(u.id)).map((u) => u.login);
  const people =
    who.mode === "new"
      ? who.user.login
      : who.mode === "none"
        ? t("access.toNobody")
        : [
            groups && t("access.toGroups", { list: groups }),
            logins.length && t("access.toUsers", { list: logins.slice(0, 15).join(", "), n: logins.length }),
          ]
            .filter(Boolean)
            .join("; ");
  const folders = Object.entries(role.folderAccess).map(
    ([id, levels]) => `«${words.place(id)}» — ${words.level("cam", levels["cam"] ?? null)}`,
  );
  return (
    <>
      {!letsIn(role) && <div className="nt err">{t("access.noLoginRight")}</div>}
      {who.mode === "new" && !who.user.enabled && <div className="nt">{t("access.warn.madeOff")}</div>}
      <p className="acc-hint">{t("access.toDraftHint")}</p>
      <ol className="acc-plan">
        <li>
          {t("access.roleTitle", { name: role.name.trim() })}
          {role.comment && ` — ${role.comment}`}
        </li>
        <li>
          {t("access.review.who", { people })}
          {who.mode !== "none" && who.until && ` · ${t("access.until", { date: words.date(who.until) })}`}
        </li>
        <li>{t("access.review.rights", { list: words.rights(role) })}</li>
        <li>{t("access.review.folders", { list: folders.join(", ") || t("common.no") })}</li>
      </ol>
    </>
  );
}
