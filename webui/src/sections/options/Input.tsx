import type { InputHTMLAttributes } from "react";

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value: string;
  /** back — вернуть прежнее значение в поле */
  onDone: (value: string, back: () => void) => void;
}
/** Значение уходит, когда из поля ушли или нажали Enter. */
export function Input({ value, onDone, ...rest }: InputProps) {
  return (
    <input
      key={value}
      type="text"
      {...rest}
      defaultValue={value}
      onBlur={(e) => {
        const field = e.currentTarget;
        if (field.value !== value)
          onDone(field.value, () => {
            field.value = value;
          });
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
