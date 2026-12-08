import { useState } from "react";
import { useIntl } from "react-intl";
import type { DayGroup, ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Card, IconButton } from "../parts";
import { useLists } from "../queries";
import { DAYS } from "./days";
import { iso } from "../../../core/schedules";
import { cycleDay, dateOf, DAY_MIN, daySpans, dow, hm, ownDay, sun, type Span } from "./math";
import { useScheduleText } from "./useScheduleText";

const total = (spans: readonly Span[]) => spans.reduce((n, [a, b]) => n + b - a, 0);
const pc = (min: number) => `${(min / DAY_MIN) * 100}%`;

/** «Проверка по календарю»: месяц и почему день такой. */
export function CalendarCard({ schedule, now }: { schedule: ScheduleWrite; now: Date }) {
  const t = useT();
  const intl = useIntl();
  const text = useScheduleText();
  const { groups } = useLists();
  const today = iso(now);
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: count }, (_, i) => {
    const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
    return { date, spans: daySpans(schedule, groups, date), source: ownDay(schedule, groups, date).source.type };
  });
  const CLASS = { base: "", special: "ovr", out: "out" } as const;
  return (
    <Card title={t("rules.cal")}>
      <div className="sch-calhd">
        <IconButton icon="chevron-left" label={t("rules.cal.prev")} onClick={() => shift(-1)} />
        <b>{intl.formatDate(month, { month: "long", year: "numeric" })}</b>
        <IconButton icon="chevron-right" label={t("rules.cal.next")} onClick={() => shift(1)} />
        <Button
          small
          onClick={() => {
            setDay(today);
            setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
          }}
        >
          {t("rules.sch.today")}
        </Button>
        <span className="sub">
          {t("rules.cal.total", { time: text.duration(cells.reduce((n, c) => n + total(c.spans), 0)) })}
        </span>
      </div>
      <div className="sch-cal">
        {DAYS.map((d) => (
          <span key={d} className="sch-cw">
            {text.dow(d)}
          </span>
        ))}
        {Array.from({ length: dow(month) - 1 }, (_, i) => (
          <span key={`pad${i}`} className="sch-cd pad" />
        ))}
        {cells.map(({ date, spans, source }) => {
          const id = iso(date);
          const cls = ["sch-cd", CLASS[source], id === today && "today", id === day && "on"];
          return (
            <button
              key={id}
              type="button"
              className={cls.filter(Boolean).join(" ")}
              aria-pressed={id === day}
              aria-label={`${text.longDate(id)}: ${text.spans(spans)}`}
              onClick={() => setDay(id)}
            >
              <span className="n">{date.getDate()}</span>
              <span className="sch-mini">
                {spans.map(([a, b]) => (
                  <i key={a} style={{ insetInlineStart: pc(a), width: pc(Math.max(b - a, 20)) }} />
                ))}
              </span>
              <span className="h">
                {spans.length > 0 && t("rules.cal.hours", { n: Math.round(total(spans) / 6) / 10 })}
              </span>
            </button>
          );
        })}
      </div>
      <div className="sch-lg">
        <span>
          <i />
          {t("rules.cal.base")}
        </span>
        <span>
          <i className="ovr" />
          {t("rules.cal.special")}
        </span>
        <span>
          <i className="out" />
          {t("rules.cal.out")}
        </span>
      </div>
      <Why schedule={schedule} groups={groups} day={day} />
      <p className="sub">{t("rules.cal.hint")}</p>
    </Card>
  );
}

function Why({ schedule: s, groups, day }: { schedule: ScheduleWrite; groups: DayGroup[]; day: string }) {
  const t = useT();
  const intl = useIntl();
  const text = useScheduleText();
  const date = dateOf(day);
  const { source } = ownDay(s, groups, date);
  const spans = daySpans(s, groups, date);
  const why = (): string => {
    if (source.type === "out") return t("rules.why.out");
    if (source.type === "special") {
      const o = s.overrides[source.n];
      return o ? t("rules.why.special", { name: text.group(o.dayGroupId), what: text.special(o) }) : "";
    }
    switch (s.kind) {
      case "week":
        return t("rules.why.week", {
          day: intl.formatDate(date, { weekday: "long" }),
          list: text.list(s.week[dow(date) - 1] ?? []),
        });
      case "cycle": {
        const n = cycleDay(s.cycle, date);
        return t("rules.why.cycle", { n: n + 1, all: s.cycle.length, list: text.list(s.cycle.days[n] ?? []) });
      }
      case "dates":
        return t(s.dates.some((x) => x.date === day) ? "rules.why.date" : "rules.why.noDate");
      case "astro": {
        const time = (rise: boolean) => {
          const at = sun(date, s.astro, rise);
          return typeof at === "number" ? hm(at) : "—";
        };
        return t("rules.sch.sun.times", { rise: time(true), set: time(false) });
      }
      case "always":
        return t("rules.why.always");
      default:
        return t("rules.why.never");
    }
  };
  return (
    <div className="sch-why" role="status">
      <b>{intl.formatDate(date, { dateStyle: "full" })}</b>
      <ul>
        <li>{why()}</li>
        <li>
          <b>{t("rules.why.total", { list: text.spans(spans), time: text.duration(total(spans)), n: spans.length })}</b>
        </li>
      </ul>
    </div>
  );
}
