import { useState } from "react";
import type { ObjectMode } from "../../../core/api/gen/contract.schemas";
import { wallNow } from "../../../core/zone";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { blankSchedule } from "../../../core/schedules";
import { useLists } from "../queries";
import { ScheduleDialog } from "../schedule/ScheduleDialog";
import { useScheduleText } from "../schedule/useScheduleText";
import { useModes } from "./useModes";

/** Когда включается режим. */
export function ModeSchedule({ mode: m, disabled }: { mode: ObjectMode; disabled: boolean }) {
  const t = useT();
  const { can } = useSystem();
  const text = useScheduleText();
  const { schedules } = useLists();
  const { change } = useModes();
  const [dialog, setDialog] = useState<"new" | "edit" | null>(null);
  const schedule = schedules.find((s) => s.id === m.scheduleId);
  const gone = !!m.scheduleId && !schedule;
  const set = (id: string | null, name: string) =>
    void change(m.id, { scheduleId: id }, t("rules.mode.scheduleChanged", { name: m.name, schedule: name }));
  const pick = (id: string) => {
    const next = schedules.find((s) => s.id === id);
    if (id === "+new") setDialog("new");
    else if (next) set(id, `«${next.name}»`);
    else set(null, t("rules.mode.onlyManual"));
  };
  return (
    <>
      <select
        aria-label={t("rules.mode.when", { name: m.name })}
        value={gone ? "gone" : (m.scheduleId ?? "")}
        disabled={disabled}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">{t("rules.mode.manualOnly")}</option>
        {gone && (
          <option value="gone" disabled>
            {t("rules.sch.gone")}
          </option>
        )}
        <optgroup label={t("rules.group.schedule")}>
          {schedules
            .filter((s) => !s.owner || s.id === m.scheduleId)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.owner ? t("rules.sch.hereName", { name: s.name }) : s.name}
              </option>
            ))}
        </optgroup>
        {can("createSchedule") && (
          <optgroup label={t("common.more")}>
            <option value="+new">{t("rules.mode.newSchedule")}</option>
          </optgroup>
        )}
      </select>
      <div className="sub">
        {schedule ? (
          <>
            {`${text.full(schedule)} · `}
            <button type="button" className="lk" disabled={disabled} onClick={() => setDialog("edit")}>
              {t("rules.edit")}
            </button>
          </>
        ) : (
          t("rules.mode.manualHint")
        )}
      </div>
      {dialog === "edit" && schedule && (
        <ScheduleDialog schedule={schedule} from={{ type: "mode", id: m.id }} onClose={() => setDialog(null)} />
      )}
      {dialog === "new" && (
        <ScheduleDialog
          schedule={null}
          first={blankSchedule(m.name, wallNow())}
          onSaved={(s) => set(s.id, `«${s.name}»`)}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
