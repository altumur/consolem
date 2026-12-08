interface Option {
  id: string;
  label: string;
  group: string;
}
interface Props {
  label: string;
  value: string;
  /** Чем назвать значение, которого нет в списке */
  unknown: string;
  options: readonly Option[];
  onChange: (id: string) => void;
}
/** Список с группами. Значение, которого система больше не объявляет, остаётся видно. */
export function GroupedSelect({ label, value, unknown, options, onChange }: Props) {
  const groups = [...new Set(options.map((o) => o.group))];
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {!options.some((o) => o.id === value) && <option value={value}>{unknown}</option>}
      {groups.map((group) => (
        <optgroup key={group} label={group}>
          {options
            .filter((o) => o.group === group)
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}
