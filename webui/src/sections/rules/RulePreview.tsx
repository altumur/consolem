import type { RuleContent, Schedule, ScheduleWrite } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { emptyRule } from "./model";
import { useScheduleText } from "./schedule/useScheduleText";
import { useChanges } from "./useChanges";
import { useRuleWords } from "./words";

interface Props {
  /** null — правило новое */
  was: RuleContent | null;
  now: RuleContent;
  /** Расписания, которых на сервере ещё нет */
  schedules: readonly Pick<Schedule, "id" | "name">[];
}
/** Правило, которое предлагает ассистент: что изменится. */
export function RulePreview({ was, now, schedules }: Props) {
  const t = useT();
  const words = useRuleWords(was ? [was, now] : [now], schedules);
  // Состояние нового правила говорит строка под ним
  const start = { ...emptyRule(now.start, now.name), enabled: now.enabled, logOnly: now.logOnly };
  const changes = useChanges(words)(was ?? start, now);
  const isGone = (after: string) => was !== null && after === "—";
  return (
    <>
      {!was && <div className="asst-chg">{words.summary(now)}</div>}
      {changes.map(({ label, n, before, after }) => (
        <div key={`${label} ${n ?? 0}`} className={isGone(after) ? "asst-chg bad" : "asst-chg"}>
          {t("rules.preview.change", {
            label: t(label, { n: n ?? 0 }),
            kind: isGone(after) ? "gone" : !was || before === "—" ? "new" : "other",
            before,
            after,
          })}
        </div>
      ))}
      {was && !changes.length && <div className="asst-chg">{t("rules.preview.same")}</div>}
      {changes.some((c) => isGone(c.after)) && <div className="asst-chg bad">{t("rules.preview.gone")}</div>}
    </>
  );
}

export function SchedulePreview({ schedule }: { schedule: ScheduleWrite }) {
  return <div className="asst-chg">{useScheduleText().full(schedule)}</div>;
}
