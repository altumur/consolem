interface Props {
  label: string;
  value: string;
  onChange: ((value: string) => void) | null;
}
/** Время. Пишется по уходу из поля и по Enter: при наборе часов минуты ещё старые. */
export function TimeInput({ label, value, onChange }: Props) {
  const commit = (next: string) => {
    if (next && next !== value) onChange?.(next);
  };
  return (
    <input
      key={value}
      type="time"
      aria-label={label}
      defaultValue={value}
      disabled={!onChange}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit(e.currentTarget.value);
      }}
    />
  );
}
