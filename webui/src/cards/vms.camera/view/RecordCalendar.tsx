import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getUnitRecordingDays } from "../../../core/api/gen/contract";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { wallDate, wallMs } from "../../../core/zone";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { dayStart, useTime } from "../../../form/frame/time";
import type { Timeline } from "./useTimeline";

/** Сутки шкалы: соседние — стрелками, любые — по календарю записи. */
export function RecordCalendar({ timeline }: { timeline: Timeline }) {
  const t = useT();
  const time = useTime();
  const [open, setOpen] = useState(false);
  const { center, now, day } = timeline;
  const pick = (at: number) => {
    setOpen(false);
    timeline.goDay(at, () => toast(t("view.cal.empty")));
  };
  const step = (shift: number) => {
    const at = dayStart(center, shift);
    if (at <= now) pick(at);
  };
  return (
    <span
      className="vw-calw"
      // Не Popover: на весь экран развёрнут только плеер, и панель вне него не видна
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        setOpen(false);
      }}
    >
      <span className="vw-seg vw-dayb">
        <button
          type="button"
          className="vw-segb"
          title={t("view.cal.prevDay")}
          aria-label={t("view.cal.prevDay")}
          onClick={() => step(-1)}
        >
          <Icon name="chevron-left" />
        </button>
        <button
          type="button"
          className="vw-segb vw-calb"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-pressed={day !== null}
          title={t("view.cal.pick")}
          onClick={() => setOpen(!open)}
        >
          <Icon name="calendar-days" />
          {time.date(center)}
        </button>
        <button
          type="button"
          className="vw-segb"
          title={t("view.cal.nextDay")}
          aria-label={t("view.cal.nextDay")}
          onClick={() => step(1)}
        >
          <Icon name="chevron-right" />
        </button>
      </span>
      {open && <Month uid={timeline.uid} start={day ?? now} now={now} day={day} onPick={pick} />}
    </span>
  );
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

interface MonthProps {
  uid: string;
  /** С какого месяца открыть */
  start: number;
  now: number;
  day: number | null;
  onPick: (at: number) => void;
}
function Month({ uid, start, now, day, onPick }: MonthProps) {
  const t = useT();
  const time = useTime();
  const problemText = useProblemText();
  const [first, setFirst] = useState(() => new Date(wallDate(start).getFullYear(), wallDate(start).getMonth(), 1));
  const monthOf = (shift: number) => new Date(first.getFullYear(), first.getMonth() + shift, 1);
  const today = dayStart(now);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const last = Math.min(wallMs(new Date(first.getFullYear(), first.getMonth(), days)), today);
  const read = useQuery({
    queryKey: ["recordingDays", uid, first.getTime(), last],
    queryFn: () => getUnitRecordingDays(uid, { from: isoDay(first), to: isoDay(wallDate(last)) }),
  });
  const recorded = new Map(read.data?.days.map((d) => [d.date, d.recorded]));
  const monday = (first.getDay() + 6) % 7;
  return (
    <div className="vw-cal" role="dialog" aria-label={t("view.cal")} tabIndex={-1}>
      <div className="vw-cal-top">
        <button
          type="button"
          className="vw-cb"
          aria-label={t("view.cal.prevMonth")}
          autoFocus
          onClick={() => setFirst(monthOf(-1))}
        >
          <Icon name="chevron-left" size={16} />
        </button>
        <span className="vw-cal-mon">{time.month(wallMs(first))}</span>
        <button
          type="button"
          className="vw-cb"
          aria-label={t("view.cal.nextMonth")}
          disabled={wallMs(monthOf(1)) > today}
          onClick={() => setFirst(monthOf(1))}
        >
          <Icon name="chevron-right" size={16} />
        </button>
      </div>
      <div className="vw-cal-grid">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <span key={d} className="vw-cal-dow">
            {/* 1 января 2024 года — понедельник */}
            {capital(time.weekday(wallMs(new Date(2024, 0, d))))}
          </span>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(first.getFullYear(), first.getMonth(), i + 1);
          const at = wallMs(date);
          const has = recorded.get(isoDay(date));
          const future = at > today;
          const state = future ? "fut" : has === undefined ? "unk" : has ? "rec" : "no";
          return (
            <button
              key={at}
              type="button"
              className={`vw-cal-d ${state}${at === today ? " today" : ""}`}
              style={i === 0 ? { gridColumnStart: monday + 1 } : undefined}
              disabled={future || has === false}
              aria-pressed={at === day}
              title={state === "fut" ? undefined : t(`view.cal.${state}`)}
              onClick={() => onPick(at)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="vw-cal-lg">
        <span>
          <i className="rec" />
          {t("view.cal.legendRec")}
        </span>
        <span>
          <i className="no" />
          {t("view.tip.none")}
        </span>
        {read.isFetching && <span className="sub">{t("common.loading")}</span>}
      </div>
      {read.error && <p className="sub">{problemText(read.error)}</p>}
      {!!read.data?.unavailable.length && <p className="sub">{t("view.cal.partial")}</p>}
      <div className="vw-cal-f">
        <Button small onClick={() => onPick(now)}>
          {t("view.cal.today")}
        </Button>
      </div>
    </div>
  );
}
