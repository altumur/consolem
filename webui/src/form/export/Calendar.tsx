import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useIntl } from "react-intl";
import { getUnitRecordingDays } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { wallDate, wallMs } from "../../core/zone";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";

// «Пн», как в старой
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const MONDAY = new Date(2024, 0, 1);
const dateKey = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");

interface Props {
  /** Чьи сутки с записью показать */
  camera: string | undefined;
  value: number;
  /** Под вторым полем отрезка */
  end: boolean;
  onPick: (ms: number) => void;
}
/** Месяц. Дни без записи выбрать нельзя. */
export function Calendar({ camera, value, end, onPick }: Props) {
  const t = useT();
  const intl = useIntl();
  const { can } = useSystem();
  const [now] = useState(() => Date.now());
  const chosen = wallDate(value);
  const [month, setMonth] = useState(() => new Date(chosen.getFullYear(), chosen.getMonth(), 1));
  const at = (day: number) => new Date(month.getFullYear(), month.getMonth(), day);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const range = { from: dateKey(month), to: dateKey(last) };
  const { data } = useQuery({
    queryKey: ["export", "days", camera, range.from],
    enabled: camera !== undefined && can("getUnitRecordingDays"),
    staleTime: 60_000,
    queryFn: async () =>
      new Map((await getUnitRecordingDays(camera ?? "", range)).days.map((d) => [d.date, d.recorded])),
  });
  const step = (by: number) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  };
  return (
    <div className="exp-cal-row">
      {end && <div />}
      <div className="exp-cal">
        <div className="exp-cal-top">
          <Button
            small
            aria-label={t("exp.prevMonth")}
            onClick={() => {
              step(-1);
            }}
          >
            <Icon name="chevron-left" />
          </Button>
          <span className="exp-cal-mon">{intl.formatDate(wallMs(month), { month: "long", year: "numeric" })}</span>
          <Button
            small
            aria-label={t("exp.nextMonth")}
            onClick={() => {
              step(1);
            }}
          >
            <Icon name="chevron-right" />
          </Button>
        </div>
        <div className="exp-cal-grid">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={`w${String(i)}`} className="exp-cal-dow">
              {capital(intl.formatDate(wallMs(new Date(2024, 0, MONDAY.getDate() + i)), { weekday: "short" }))}
            </span>
          ))}
          {Array.from({ length: (month.getDay() + 6) % 7 }, (_, i) => (
            <span key={`e${String(i)}`} />
          ))}
          {Array.from({ length: last.getDate() }, (_, i) => {
            const day = at(i + 1);
            const free = wallMs(day) > now || data?.get(dateKey(day)) === false;
            return (
              <button
                key={i}
                type="button"
                className="exp-cal-d"
                disabled={free}
                title={free ? t("exp.noDay") : undefined}
                aria-pressed={dateKey(day) === dateKey(chosen)}
                onClick={() => {
                  day.setHours(chosen.getHours(), chosen.getMinutes(), chosen.getSeconds());
                  onPick(wallMs(day));
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <p className="sub">{t("exp.calendarNote")}</p>
      </div>
    </div>
  );
}
