import type { FunctionComponent, ReactNode } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { Schedule, ScheduleWrite } from "./api/gen/contract.schemas";

/** Части раздела «Автоматизация», которые показывают карточки: раздел карточка не видит, их подставляет оболочка. */
interface ScheduleParts {
  /** «пн–пт 08:00–20:00» */
  Text: FunctionComponent<{ schedule: Schedule }>;
  /** children — только когда расписание не действует ни в один день */
  Never: FunctionComponent<{ schedule: Schedule; children: ReactNode }>;
  /** Окно нового расписания; null — не создали */
  New: FunctionComponent<{ first: ScheduleWrite; onDone: (id: string | null) => void }>;
}
const parts = createStore<Partial<ScheduleParts>>(() => ({}));
export function setScheduleParts(list: ScheduleParts) {
  parts.setState(list);
}
export const useScheduleParts = () => useStore(parts);
