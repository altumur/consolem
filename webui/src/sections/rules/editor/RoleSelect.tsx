import { useT } from "../../../core/i18n/I18n";
import { useRoles } from "../queries";

interface Props {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
}
export function RoleSelect({ label, value, onChange }: Props) {
  const t = useT();
  const roles = useRoles();
  return (
    <div className="rl-f">
      <select
        aria-label={label}
        className={value ? undefined : "bad"}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">{t("rules.pickRole")}</option>
        {value && !roles.some((r) => r.id === value) && <option value={value}>{value}</option>}
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </div>
  );
}
