import { Popover } from "@base-ui/react/popover";
import { useState } from "react";
import type { ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { DAYS } from "./days";
import { useScheduleText } from "./useScheduleText";

interface Props {
  schedule: ScheduleWrite;
  /** 0 — понедельник */
  day: number;
  onChange: (s: ScheduleWrite) => void;
}
/** «Копировать в…»: интервалы дня — в отмеченные дни. */
export function CopyDay({ schedule, day, onChange }: Props) {
  const t = useT();
  const text = useScheduleText();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<readonly number[]>([]);
  const others = DAYS.map((_, i) => i).filter((i) => i !== day);
  const all = picked.length === others.length;
  const label = t("rules.sch.copyDay", { day: text.dow(day + 1) });
  const hint = t("rules.sch.copyDayHint");
  const copy = () => {
    const list = schedule.week[day] ?? [];
    onChange({ ...schedule, week: schedule.week.map((l, i) => (picked.includes(i) ? list : l)) });
    setOpen(false);
  };
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setPicked([]);
      }}
    >
      <Popover.Trigger
        render={
          <button type="button" className="btn s btn-icon sch-cpb" aria-label={label} title={hint}>
            <Icon name="copy" />
          </button>
        }
      />
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="end" style={{ zIndex: 50 }}>
          <Popover.Popup className="sch-pop" style={{ position: "static" }}>
            <b>{t("rules.sch.copyFrom", { day: text.dayName(day + 1) })}</b>
            <div className="sch-pdays">
              {DAYS.map((d, i) =>
                i === day ? (
                  <span key={d} className="sch-chip src" title={t("rules.sch.copySource")}>
                    {text.dow(d)}
                  </span>
                ) : (
                  <button
                    key={d}
                    type="button"
                    className={picked.includes(i) ? "sch-chip on" : "sch-chip"}
                    aria-pressed={picked.includes(i)}
                    onClick={() => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i])}
                  >
                    {text.dow(d)}
                  </button>
                ),
              )}
              <button
                type="button"
                className={all ? "sch-chip all on" : "sch-chip all"}
                aria-pressed={all}
                onClick={() => setPicked(all ? [] : others)}
              >
                {t("rules.sch.allDays")}
              </button>
            </div>
            <p className="sub">{t("rules.sch.copyHint")}</p>
            <div className="sch-pfoot">
              <Button small onClick={() => setOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button small primary disabled={!picked.length} onClick={copy}>
                {t("rules.sch.copyDo", { n: picked.length })}
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
