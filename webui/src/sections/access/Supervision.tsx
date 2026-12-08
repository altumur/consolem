import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import { Labeled } from "./Controls";
import { type AccessRole } from "./model";
import { type Props } from "./RoleFunctions";

/** Кто подтверждает вход и экспорт. */
export function Supervision({ role, locked, onChange }: Props & { onChange: (s: AccessRole["supervision"]) => void }) {
  const t = useT();
  const { state } = useAccess();
  const s = role.supervision;
  const check = (key: "login" | "export", text: string) => (
    <label className="acc-chk">
      <input
        type="checkbox"
        checked={s[key]}
        disabled={locked || !s.roleId}
        onChange={(e) => onChange({ ...s, [key]: e.target.checked })}
      />{" "}
      {text}
    </label>
  );
  return (
    <Labeled label={t("access.supervision")}>
      {(id) => (
        <>
          <select
            id={id}
            value={s.roleId ?? ""}
            disabled={locked}
            onChange={(e) => {
              const roleId = e.target.value || null;
              onChange({ roleId, login: !!roleId && (s.login || !s.export), export: !!roleId && s.export });
            }}
          >
            <option value="">{t("access.notNeeded")}</option>
            {state.roles
              .filter((r) => r.id !== role.id)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {t("access.roleNamed", { name: r.name })}
                </option>
              ))}
          </select>
          <div className="acc-chips" style={{ marginBlockStart: 6 }}>
            {check("login", t("access.signIn"))}
            {check("export", t("access.export"))}
          </div>
        </>
      )}
    </Labeled>
  );
}
