import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { Calendar } from "./Calendar";
import { Card, Errors, LateInput } from "./fields";
import { parseTime, timeText, type Period } from "./order";
import { shownPeriod, useShownCamera } from "./timeline";
import type { Ordering } from "./useOrder";

const FIVE_MINUTES = 300_000;

/** Отрезки видео или время кадра. */
export function Periods({ ordering }: { ordering: Ordering }) {
  const t = useT();
  const { feature } = useSystem();
  const { order, set, frame, errorsAt, reference } = ordering;
  const { periods } = order;
  const shownCamera = useShownCamera();
  // Под каким полем открыт календарь
  const [calendar, setCalendar] = useState<{ i: number; side: keyof Period } | null>(null);
  const change = (i: number, values: Partial<Period>) => {
    set({ periods: periods.map((p, n) => (n === i ? { ...p, ...values } : p)) });
  };
  const field = (i: number, side: keyof Period) => {
    const open = calendar?.i === i && calendar.side === side;
    return (
      <div className="exp-dt">
        <LateInput
          aria-label={t(`exp.${side}`)}
          aria-invalid={errorsAt(`/periods/${String(i)}/${side}`).length > 0}
          value={timeText(periods[i]?.[side] ?? 0)}
          onDone={(text) => {
            const ms = parseTime(text);
            if (ms === null) toast(t("exp.badTime"));
            else change(i, { [side]: ms });
            return ms !== null;
          }}
        />
        <Button
          small
          aria-label={t("exp.pickDate")}
          aria-expanded={open}
          onClick={() => {
            setCalendar(open ? null : { i, side });
          }}
        >
          <Icon name="calendar-days" />
        </Button>
      </div>
    );
  };
  const calendarOf = (i: number) =>
    calendar?.i === i && (
      <Calendar
        key={`${String(i)} ${calendar.side}`}
        camera={order.cameras[0]?.uid}
        value={periods[i]?.[calendar.side] ?? 0}
        end={calendar.side === "to"}
        onPick={(ms) => {
          change(i, { [calendar.side]: ms });
          setCalendar(null);
        }}
      />
    );
  if (frame)
    return (
      <Card title={t("exp.frameTime")}>
        <div className="exp-per">{field(0, "from")}</div>
        {calendarOf(0)}
        <Errors ordering={ordering} list={errorsAt("/at")} />
      </Card>
    );
  const many = periods.length > 1;

  return (
    <Card title={many ? `${t("exp.periods")} · ${String(periods.length)}` : t("exp.period")}>
      {periods.map((period, i) => (
        <div key={i}>
          <div className="exp-per">
            {field(i, "from")}
            <span className="exp-dash">—</span>
            {field(i, "to")}
            <Length period={period} />
            {many && (
              <Button
                small
                aria-label={t("exp.removePeriod")}
                onClick={() => {
                  setCalendar(null);
                  set({ periods: periods.filter((_, n) => n !== i) });
                }}
              >
                <Icon name="x" />
              </Button>
            )}
          </div>
          <Errors ordering={ordering} list={errorsAt(`/periods/${String(i)}`)} />
          {calendarOf(i)}
        </div>
      ))}
      <div className="live-row" style={{ marginBlockStart: 8 }}>
        {order.cameras.some((c) => c.uid === shownCamera) && (
          <Button
            small
            onClick={() => {
              const period = shownPeriod();
              if (period) set({ periods: [...periods.slice(0, -1), period], origin: t("exp.originTimeline") });
            }}
          >
            {t("exp.fromTimeline")}
          </Button>
        )}
        {feature("exportMultiPeriod") && periods.length < reference.limits.maxPeriods && (
          <Button
            small
            onClick={() => {
              const to = periods.at(-1)?.to ?? 0;
              set({ periods: [...periods, { from: to - FIVE_MINUTES, to }] });
            }}
          >
            <Icon name="plus" />
            {t("exp.addPeriod")}
          </Button>
        )}
      </div>
      <Errors ordering={ordering} list={errorsAt("/periods", true)} />
    </Card>
  );
}

function Length({ period }: { period: Period }) {
  const t = useT();
  const minutes = Math.floor((period.to - period.from) / 60_000);
  const hours = Math.floor(minutes / 60);
  return (
    <span className="exp-dur">
      {period.to <= period.from
        ? "—"
        : [
            hours > 0 && t("exp.hours", { n: hours }),
            (minutes % 60 > 0 || !hours) && t("exp.minutes", { n: minutes % 60 }),
          ]
            .filter(Boolean)
            .join(" ")}
    </span>
  );
}
