import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { Icon } from "../ui/Icon";

interface Props {
  id: string;
  value: string;
  className?: string;
  disabled?: boolean | undefined;
  onChange: (value: string) => void;
}
/** Пароль: по умолчанию скрыт, глаз показывает введённое. */
export function PasswordInput({ id, value, className = "dev-pass-input", disabled, onChange }: Props) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const label = t(shown ? "add.hidePassword" : "add.showPassword");
  return (
    <div className="dev-pass-wrap">
      <input
        id={id}
        className={className}
        type={shown ? "text" : "password"}
        autoComplete="new-password"
        placeholder="****"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className={shown ? "dev-pass-toggle on" : "dev-pass-toggle"}
        aria-pressed={shown}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => setShown(!shown)}
      >
        <Icon name="eye" />
      </button>
    </div>
  );
}
