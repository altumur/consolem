import type { Ref } from "react";

interface Option {
  id: string;
  label: string;
  group: string;
  /** Слова, по которым пункт ещё находит поиск, через | */
  find?: string;
}
interface Props {
  label: string;
  className?: string;
  value: string;
  /** Чем назвать значение, которого нет в списке */
  unknown: string;
  options: readonly Option[];
  ref?: Ref<HTMLSelectElement> | undefined;
  onChange: (id: string) => void;
}
/** Список с группами. Значение, которого система больше не объявляет, остаётся видно. */
export function GroupedSelect({ label, className, value, unknown, options, ref, onChange }: Props) {
  const groups = [...new Set(options.map((o) => o.group))];
  return (
    <select ref={ref} aria-label={label} className={className} value={value} onChange={(e) => onChange(e.target.value)}>
      {!options.some((o) => o.id === value) && <option value={value}>{unknown}</option>}
      {groups.map((group) => (
        <optgroup key={group} label={group}>
          {options
            .filter((o) => o.group === group)
            .map((o) => (
              <option key={o.id} value={o.id} data-find={o.find || undefined}>
                {o.label}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}
