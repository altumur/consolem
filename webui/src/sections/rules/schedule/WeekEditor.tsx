import { useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { Icon } from "../../../ui/Icon";
import { Segment } from "../parts";
import { CopyDay } from "./CopyDay";
import { DAYS } from "./days";
import { WEEK_TEMPLATES, type EditorProps, type WeekTemplate } from "./edit";
import { IntervalList } from "./IntervalList";
import { IntervalRows } from "./IntervalRows";
import { carryOf, dow, minuteOf } from "./math";
import { useScheduleText } from "./useScheduleText";

/** Неделя: полосы дней или список интервалов. */
export function WeekEditor({ schedule, now, onChange }: EditorProps) {
  const t = useT();
  const text = useScheduleText();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [mode, setMode] = useState<"add" | "erase">("add");
  const today = dow(now);
  return (
    <>
      <div className="sch-tools">
        <Segment
          className="sch-vseg"
          label={t("rules.sch.view")}
          value={view}
          options={(["grid", "list"] as const).map((id) => ({
            id,
            label: (
              <>
                <Icon name={id === "grid" ? "calendar-days" : "list"} />
                {t(`rules.sch.view.${id}`)}
              </>
            ),
          }))}
          onChange={setView}
        />
        {onChange && view === "grid" && (
          <Segment
            className="sch-mseg"
            label={t("rules.sch.mode")}
            value={mode}
            options={(["add", "erase"] as const).map((id) => ({
              id,
              title: t(`rules.sch.mode.${id}.tip`),
              label: (
                <>
                  <Icon name={id === "add" ? "plus" : "eraser"} />
                  {t(`rules.sch.mode.${id}`)}
                </>
              ),
            }))}
            onChange={setMode}
          />
        )}
        {onChange && (
          <select
            aria-label={t("rules.sch.template")}
            value=""
            onChange={(e) =>
              onChange({ ...schedule, week: WEEK_TEMPLATES[e.target.value as WeekTemplate].map((l) => [...l]) })
            }
          >
            <option value="">{t("rules.sch.templatePick")}</option>
            {(Object.keys(WEEK_TEMPLATES) as WeekTemplate[]).map((id) => (
              <option key={id} value={id}>
                {t(`rules.sch.tpl.${id}`)}
              </option>
            ))}
          </select>
        )}
      </div>
      {view === "list" ? (
        <IntervalList schedule={schedule} now={now} onChange={onChange} />
      ) : (
        <>
          {onChange && <p className="sub sch-dhint">{t(`rules.sch.mode.${mode}.hint`)}</p>}
          <IntervalRows
            schedule={schedule}
            erase={mode === "erase"}
            onChange={onChange}
            rows={DAYS.map((d, i) => ({
              at: { list: "week", n: i },
              label: text.dow(d),
              today: d === today,
              now: d === today ? minuteOf(now) : null,
              carry: carryOf(schedule.week[(i + 6) % 7]),
              after: onChange && <CopyDay schedule={schedule} day={i} onChange={onChange} />,
            }))}
          />
        </>
      )}
    </>
  );
}
