import type { KeyboardEvent } from "react";
import { useT } from "../../core/i18n/I18n";

interface Props {
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
  label?: string;
}
/** Переключатель с подписью: «Отправлять настройки устройству». */
export function SendSwitch({ on, onChange, disabled = false, label }: Props) {
  const t = useT();
  const text = label ?? t("add.send");
  const flip = () => {
    if (!disabled) onChange(!on);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    flip();
  };
  return (
    <span className="cs-send" onClick={flip}>
      <span
        className={["sw", on && "on", disabled && "dis"].filter(Boolean).join(" ")}
        role="switch"
        tabIndex={0}
        aria-checked={on}
        aria-disabled={disabled}
        aria-label={text}
        onKeyDown={onKeyDown}
      />
      <b>{text}</b>
    </span>
  );
}
