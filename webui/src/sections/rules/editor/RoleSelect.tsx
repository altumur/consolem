import { useT } from "../../../core/i18n/I18n";
import { useRoles } from "../queries";

interface Props {
  label: string;
  value: string | null;
  /** Подпись пустого выбора */
  empty?: string;
  onChange: (id: string | null) => void;
}
export function RoleSelect({ label, value, empty, onChange }: Props) {
  const t = useT();
  const roles = useRoles();
  return (
    <div className="rl-f">
      <select aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{empty ?? t("rules.pickRole")}</option>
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
