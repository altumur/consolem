import type { ReactNode } from "react";
import type { Schedule, ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useNow } from "../../../core/now";
import { wallDate } from "../../../core/zone";
import { useLists } from "../queries";
import { addDays, daySpans } from "./math";
import { ScheduleDialog } from "./ScheduleDialog";
import { useScheduleText } from "./useScheduleText";

/** Расписание словами, без особых дней. */
export function ScheduleText({ schedule }: { schedule: Schedule }) {
  return useScheduleText().base(schedule);
}

const YEAR = 400;
/** children — только когда расписание не действует ни в один день. */
export function NeverActive({ schedule, children }: { schedule: Schedule; children: ReactNode }) {
  const { groups } = useLists();
  const today = wallDate(useNow(60_000));
  const works = Array.from({ length: YEAR }, (_, i) => addDays(today, i)).some(
    (d) => daySpans(schedule, groups, d).length > 0,
  );
  return schedule.kind === "never" || !works ? children : null;
}

interface NewProps {
  first: ScheduleWrite;
  onDone: (id: string | null) => void;
}
interface NewProps {
  first: ScheduleWrite;
  onDone: (id: string | null) => void;
}
/** Новое расписание там, где оно понадобилось: пишется по «Создать». */
export function NewSchedule({ first, onDone }: NewProps) {
  return <ScheduleDialog schedule={null} first={first} onClose={() => onDone(null)} onSaved={({ id }) => onDone(id)} />;
}
