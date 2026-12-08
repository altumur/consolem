import { useState } from "react";
import { useIntl } from "react-intl";
import type { DayGroup, ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { wallMs } from "../../../core/zone";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { Card } from "../parts";
import { useLists } from "../queries";
import { DAYS } from "./days";
import { iso } from "../../../core/schedules";
import { addDays, cycleDay, dateOf, DAY_MIN, daySpans, dow, groupHits, hm, ownDay, sun, type Span } from "./math";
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
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: count }, (_, i) => {
    const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
    return { date, spans: daySpans(schedule, groups, date), source: ownDay(schedule, groups, date).source };
  });
  const CLASS = { base: "", special: "ovr", out: "out" } as const;
  const name = intl.formatDate(wallMs(month), { month: "long" });
  const turn = (n: 1 | -1) => (
    <Button
      small
      className="btn-icon"
      aria-label={t(n < 0 ? "rules.cal.prev" : "rules.cal.next")}
      onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))}
    >
      <Icon name={n < 0 ? "chevron-left" : "chevron-right"} />
    </Button>
  );
  const tip = ({ date, spans, source }: (typeof cells)[number]) => {
    const special = source.type === "special" ? schedule.overrides[source.n] : undefined;
    return `${text.dayDate(iso(date))}: ${text.spans(spans)}` + (special ? ` (${text.group(special.dayGroupId)})` : "");
  };
  return (
    <Card title={t("rules.cal")}>
      <div className="sch-calhd">
        {turn(-1)}
        <b>{`${name.charAt(0).toUpperCase()}${name.slice(1)} ${String(month.getFullYear())}`}</b>
        {turn(1)}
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
          <span key={`pad${String(i)}`} className="sch-cd pad" />
        ))}
        {cells.map((cell) => {
          const { date, spans, source } = cell;
          const id = iso(date);
          const cls = ["sch-cd", CLASS[source.type], id === today && "today", id === day && "on"];
          return (
            <button
              key={id}
              type="button"
              className={cls.filter(Boolean).join(" ")}
              aria-pressed={id === day}
              title={tip(cell)}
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
  const text = useScheduleText();
  const date = dateOf(day);
  const { source } = ownDay(s, groups, date);
  const spans = daySpans(s, groups, date);
  const late = ownDay(s, groups, addDays(date, -1)).spans.find(([, b]) => b > DAY_MIN);
  const special = (n: number): string[] => {
    const o = s.overrides[n];
    if (!o) return [];
    const also = s.overrides
      .slice(n + 1)
      .filter((x) =>
        groupHits(
          groups.find((g) => g.id === x.dayGroupId),
          date,
        ),
      )
      .map((x) => `«${text.group(x.dayGroupId)}»`);
    return [
      t("rules.why.special", { name: text.group(o.dayGroupId), what: text.special(o) }),
      ...(also.length ? [t("rules.why.also", { n: also.length, names: also.join(", ") })] : []),
    ];
  };
  const usual = (): string => {
    switch (s.kind) {
      case "week":
        return t("rules.why.week", { day: text.weekday(date), list: text.list(s.week[dow(date) - 1] ?? []) });
      case "cycle": {
        const n = cycleDay(s.cycle, date);
        return t("rules.why.cycle", {
          n: n + 1,
          all: s.cycle.length,
          start: text.longDate(s.cycle.start),
          list: text.list(s.cycle.days[n] ?? []),
        });
      }
      case "dates":
        return t(s.dates.some((x) => x.date === day) ? "rules.why.date" : "rules.why.noDate");
      case "astro": {
        const time = (rise: boolean) => {
          const at = sun(date, s.astro, rise);
          return typeof at === "number" ? hm(at) : "—";
        };
        return t("rules.why.sun", { rise: time(true), set: time(false) });
      }
      case "always":
        return t("rules.why.always");
      default:
        return t("rules.why.never");
    }
  };
  const why = (): string[] => {
    if (source.type === "out") return [t("rules.why.out", { term: text.valid(s.valid) })];
    return source.type === "special" ? special(source.n) : [usual()];
  };
  return (
    <div className="sch-why" role="status">
      <b>{`${text.longDate(day)}, ${text.weekday(date)}`}</b>
      <ul>
        {why().map((line) => (
          <li key={line}>{line}</li>
        ))}
        {late && <li>{t("rules.why.carry", { at: hm(Math.min(late[1] - DAY_MIN, DAY_MIN)) })}</li>}
        <li>
          <b>{t("rules.why.total", { list: text.spans(spans), time: text.duration(total(spans)), n: spans.length })}</b>
        </li>
      </ul>
    </div>
  );
}
