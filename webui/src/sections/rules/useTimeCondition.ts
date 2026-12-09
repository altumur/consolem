import { useT } from "../../core/i18n/I18n";
import { useLists } from "./queries";
import { useScheduleText } from "./schedule/useScheduleText";
import type { RuleWords } from "./words";

/** Условие «Время» с расписанием: «Внерабочее время» (пн–пт 20:00–08:00). */
export function useTimeCondition(words: RuleWords) {
  const t = useT();
  const { base } = useScheduleText();
  const { schedules } = useLists();
  return (id: string | undefined) => {
    const s = schedules.find((x) => x.id === id);
    return t("rules.cond.timeFull", { name: words.schedule(id), when: s ? base(s) : "", has: s ? "yes" : "no" });
  };
}
