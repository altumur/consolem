import type { ButtonHTMLAttributes, Ref } from "react";

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "type"> {
  primary?: boolean;
  danger?: boolean;
  small?: boolean;
  /** Идёт запрос: кнопка не нажимается, но не сереет */
  busy?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}
export function Button({ primary, danger, small, busy, className, onClick, children, ...rest }: Props) {
  const cls = ["btn", small && "s", primary && "pri", danger && "danger", className].filter(Boolean).join(" ");
  return (
    <button
      type="button"
      className={cls}
      {...rest}
      {...(busy && { "data-loading": "", "aria-busy": true, "aria-disabled": true })}
      onClick={busy ? undefined : onClick}
    >
      {children}
    </button>
  );
}
