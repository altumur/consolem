import { useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { DAYS } from "./days";
import { type EditorProps, groups, type IntervalGroup, regroup } from "./edit";
import { Blocks, Ruler } from "./IntervalRows";
import { carryOf, DAY_MIN, dow, type Interval, span } from "./math";
import { TimeInput } from "./TimeInput";
import { useScheduleText } from "./useScheduleText";

/** Неделя списком: интервал и дни, где он есть. */
export function IntervalList({ schedule, now, onChange }: EditorProps) {
  const t = useT();
  const text = useScheduleText();
  // Интервала без дней у расписания нет: он живёт здесь, пока день не отметят
  const [fresh, setFresh] = useState<Interval[]>([]);
  const rows = groups(schedule.week);
  const dropFresh = (i: number) => setFresh(fresh.toSpliced(i, 1));
  return (
    <>
      <div className="sch-list">
        {rows.map((g, i) => (
          <Row
            key={g.interval.join()}
            group={g}
            n={i + 1}
            onTime={onChange && ((next) => onChange(regroup(schedule, g.interval, g.days, next)))}
            onDays={(days) => onChange?.(regroup(schedule, g.interval, days))}
          />
        ))}
        {fresh.map((interval, i) => (
          <Row
            key={`fresh${i}`}
            group={{ interval, days: [] }}
            n={rows.length + i + 1}
            onTime={(next) => setFresh(fresh.with(i, next))}
            onDays={(days) => {
              dropFresh(i);
              if (days.length) onChange?.(regroup(schedule, interval, [...days, ...daysOf(rows, interval)]));
            }}
          />
        ))}
        {!rows.length && !fresh.length && <p className="sub">{t("rules.sch.listEmpty")}</p>}
      </div>
      {onChange && (
        <div className="rl-foot">
          <Button small onClick={() => setFresh([...fresh, ["09:00", "18:00"]])}>
            <Icon name="plus" />
            {t("rules.sch.interval")}
          </Button>
        </div>
      )}
      <p className="sub">{t("rules.sch.listHint")}</p>
      <div className="sch-rows sch-rows-ro">
        <Ruler />
        {DAYS.map((d, i) => (
          <div key={d} className={d === dow(now) ? "sch-row today" : "sch-row"}>
            <div className="sch-lab">{text.dow(d)}</div>
            <div className="sch-bar ro">
              <Blocks
                list={(schedule.week[i] ?? []).map(span)}
                carry={carryOf(schedule.week[(i + 6) % 7])}
                now={null}
              />
            </div>
            <span />
          </div>
        ))}
      </div>
    </>
  );
}
const daysOf = (rows: readonly IntervalGroup[], iv: Interval) =>
  rows.find((g) => g.interval.join() === iv.join())?.days ?? [];

interface RowProps {
  group: IntervalGroup;
  n: number;
  onTime: ((next: Interval) => void) | null;
  onDays: (days: number[]) => void;
}
function Row({ group: { interval, days }, n, onTime, onDays }: RowProps) {
  const t = useT();
  const text = useScheduleText();
  const [from = "", to = ""] = interval;
  const [a, b] = span(interval);
  const all = days.length === 7;
  return (
    <div className={days.length ? "sch-li" : "sch-li pend"}>
      <span className="sch-iv">
        <TimeInput label={t("rules.sch.listFrom", { n })} value={from} onChange={onTime && ((v) => onTime([v, to]))} />
        <span>–</span>
        <TimeInput label={t("rules.sch.listTo", { n })} value={to} onChange={onTime && ((v) => onTime([from, v]))} />
      </span>
      <span className="sch-dur sub">
        {text.duration(b - a)}
        {b > DAY_MIN && ` · ${t("rules.sch.overnight")}`}
      </span>
      <div className="sch-pdays">
        {DAYS.map((d, i) => (
          <button
            key={d}
            type="button"
            className={days.includes(i) ? "sch-chip on" : "sch-chip"}
            aria-pressed={days.includes(i)}
            aria-label={t(`rules.dowFull.${d}`)}
            disabled={!onTime}
            onClick={() => onDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}
          >
            {text.dow(d)}
          </button>
        ))}
        <button
          type="button"
          className={all ? "sch-chip all on" : "sch-chip all"}
          aria-pressed={all}
          disabled={!onTime}
          onClick={() => onDays(all ? [] : DAYS.map((_, i) => i))}
        >
          {t("rules.sch.all")}
        </button>
      </div>
      {onTime && (
        <button
          type="button"
          className="lk sch-x"
          aria-label={t("rules.sch.dropIntervalN", { n })}
          title={t("rules.sch.dropInterval")}
          onClick={() => onDays([])}
        >
          <Icon name="x" size={12} />
        </button>
      )}
      {!days.length && <span className="sub sch-lnote">{t("rules.sch.pickDays")}</span>}
    </div>
  );
}
