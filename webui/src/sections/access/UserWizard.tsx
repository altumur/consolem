import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { emailProblem, loginProblem, passwordProblem } from "./checks";
import { SwitchLine, TextField } from "./Controls";
import { addUser, newUser, toggle } from "./edits";
import { roleOf, type AccessState, type User } from "./model";
import { isPast } from "./people";
import { PasswordField } from "./Password";
import { RolePicks } from "./RolePicks";
import { sessionCount } from "./UserAccount";
import { useGo } from "./useGo";
import { useAccessReference, useDate } from "./useWords";
import { useKept, Wizard } from "./Wizard";

export const NEW_USER = {
  login: "",
  name: "",
  email: "",
  enabled: true,
  expires: "",
  web: "0",
  mobile: "0",
  password: "",
};
export type NewUserForm = typeof NEW_USER;
export const userOfForm = (f: NewUserForm, today: string, rest: Partial<User> = {}) =>
  newUser(f.login.trim(), {
    name: f.name.trim(),
    email: f.email.trim(),
    enabled: f.enabled,
    expiresDate: f.expires || null,
    webSessions: sessionCount(f.web),
    mobileSessions: sessionCount(f.mobile),
    createdDate: today,
    password: f.password,
    ...rest,
  });
/** Что мешает создать пользователя. */
export function useUserProblem() {
  const t = useT();
  const { passwordPolicy } = useAccessReference();
  const { state, today } = useAccess();
  return (f: NewUserForm, within: AccessState = state): string | null => {
    const login = loginProblem(f.login, within);
    const email = emailProblem(f.email);
    const password = passwordProblem(passwordPolicy, f.password, f.login);
    if (login) return t("access.fieldProblem", { field: t("access.login"), why: t(login) });
    if (email) return t(email);
    if (isPast(f.expires, today)) return t("access.datePast");
    if (password) return t("access.fieldProblem", { field: t("access.password.label"), why: t(password) });
    return null;
  };
}

export function UserFields({
  value,
  onChange,
}: {
  value: NewUserForm;
  onChange: (patch: Partial<NewUserForm>) => void;
}) {
  const t = useT();
  const { feature } = useSystem();
  const { state, today } = useAccess();
  const login = value.login ? loginProblem(value.login, state) : null;
  const email = emailProblem(value.email);
  return (
    <>
      <div className="g">
        <TextField
          label={t("access.login")}
          value={value.login}
          error={login && t(login)}
          onChange={(v) => onChange({ login: v })}
        />
        <TextField label={t("access.name")} value={value.name} onChange={(name) => onChange({ name })} />
        <TextField
          label={t("access.email")}
          value={value.email}
          error={email && t(email)}
          onChange={(v) => onChange({ email: v })}
        />
        <TextField
          type="date"
          label={t("access.accountUntilEmpty")}
          value={value.expires}
          error={isPast(value.expires, today) ? t("access.datePast") : null}
          onChange={(expires) => onChange({ expires })}
        />
        {feature("accessSessions") && (
          <>
            <TextField
              type="number"
              min={0}
              max={99}
              label={t("access.limitWeb")}
              value={value.web}
              onChange={(web) => onChange({ web })}
            />
            <TextField
              type="number"
              min={0}
              max={99}
              label={t("access.limitMobile")}
              value={value.mobile}
              onChange={(mobile) => onChange({ mobile })}
            />
          </>
        )}
        <SwitchLine on={value.enabled} label={t("access.enabled")} onChange={(enabled) => onChange({ enabled })}>
          {t(value.enabled ? "access.enabled" : "access.disabled")}
        </SwitchLine>
      </div>
      <PasswordField login={value.login} value={value.password} onChange={(password) => onChange({ password })} />
    </>
  );
}

/** «Новый пользователь»: учётная запись → роли → проверка. */
export function UserWizard({ onClose }: { onClose: () => void }) {
  const t = useT();
  const go = useGo();
  const date = useDate();
  const problem = useUserProblem();
  const { state, today, change } = useAccess();
  const form = useKept("user", { ...NEW_USER, step: 0, roleIds: [] as string[], until: "" });
  const { step, roleIds, until, ...fields } = form.value;
  const names = roleIds.map((id) => roleOf(state, id)?.name).join(", ");
  const past = isPast(until, today);
  const close = () => {
    form.drop();
    onClose();
  };
  const done = () => {
    const roleUntil = until ? Object.fromEntries(roleIds.map((id) => [id, until])) : {};
    const user = userOfForm(fields, today, { roleIds, roleUntil });
    if (!change(addUser(user))) return;
    close();
    toast(t("access.userAdded", { login: user.login }));
    go(`user:${user.id}`, "account");
  };
  const summary: [string, string][] = [
    [t("access.login"), fields.login],
    [t("access.name"), fields.name],
    [t("access.email"), fields.email],
    [t("access.state"), t(fields.enabled ? "access.enabled" : "access.disabled")],
    [t("access.accountUntil"), fields.expires && date(fields.expires)],
    [t("access.roles"), (names || t("common.no")) + (until ? ` · ${t("access.until", { date: date(until) })}` : "")],
  ];
  return (
    <Wizard
      title={t("access.newUser")}
      at={step}
      onStep={(to) => form.put({ step: to })}
      sum={[fields.login, t("access.rolesCount", { n: roleIds.length })].filter(Boolean).join(" · ")}
      action={t("access.toDraft")}
      dirty={form.dirty}
      onDone={done}
      onCancel={close}
      onClose={() => {
        // Пароль закрытое окно не хранит
        if (form.dirty) form.put({ password: "" });
        onClose();
      }}
      steps={[
        {
          id: "account",
          label: t("access.account"),
          why: problem(fields),
          body: <UserFields value={fields} onChange={form.put} />,
        },
        {
          id: "roles",
          label: t("access.roles"),
          why: past ? t("access.datePast") : null,
          body: (
            <>
              <RolePicks value={roleIds} onToggle={(id, on) => form.put({ roleIds: toggle(roleIds, id, on) })} />
              <TextField
                type="date"
                label={t("access.rolesUntilEmpty")}
                value={until}
                onChange={(v) => form.put({ until: v })}
              />
            </>
          ),
        },
        {
          id: "end",
          label: t("access.review"),
          body: (
            <>
              {!roleIds.length && <div className="nt">{t("access.warn.noRolesUser")}</div>}
              <p className="acc-hint">{t("access.toDraftHint")}</p>
              <dl className="wz-kv">
                {summary
                  .filter(([, v]) => v)
                  .map(([label, value]) => (
                    <div key={label} style={{ display: "contents" }}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
              </dl>
            </>
          ),
        },
      ]}
    />
  );
}
