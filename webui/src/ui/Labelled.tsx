import { useId, type ReactNode } from "react";

interface Props {
  label: string;
  className?: string;
  /** Поле с этим id */
  children: (id: string) => ReactNode;
}
/** Подпись над полем. */
export function Labelled({ label, className, children }: Props) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  );
}
