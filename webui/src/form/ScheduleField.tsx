import { useQuery } from "@tanstack/react-query";
import { useSystem } from "../core/kinds/SystemProvider";
import { schedulesQuery } from "../core/schedules";

interface Props {
  id: string;
  bad: boolean;
  value: string;
  onChange: (id: string | null) => void;
}
/** Расписание по имени: поле с x-ui-widget schedule. */
export function ScheduleField({ id, bad, value, onChange }: Props) {
  const { can } = useSystem();
  const { data } = useQuery({ ...schedulesQuery, enabled: can("listSchedules") });
  const list = data?.filter((s) => !s.owner || s.id === value) ?? [];
  return (
    <select
      id={id}
      className={bad ? "bad sf-bad" : undefined}
      aria-invalid={bad || undefined}
      value={value}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">—</option>
      {value && !list.some((s) => s.id === value) && <option value={value}>{value}</option>}
      {list.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}
