import { useState } from "react";
import { createSchedule } from "../../../core/api/gen/contract";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useAct, useLists } from "../queries";
import { blankSchedule } from "../../../core/schedules";
import { ScheduleDialog } from "./ScheduleDialog";

interface ScheduleSelectProps {
  label: string;
  value: string;
  /** Правило, у которого бывает своё расписание; null — только общие */
  ruleId: string | null;
  /** Подпись пустого выбора; нет — расписание обязательно */
  none?: string;
  /** Без своей кнопки правки */
  bare?: boolean;
  onChange: (id: string) => void;
}
/** Выбор расписания: своё, общие, встроенные; новое — прямо отсюда. */
export function ScheduleSelect({ label, value, ruleId, none, bare = false, onChange }: ScheduleSelectProps) {
  const t = useT();
  const { can } = useSystem();
  const { schedules } = useLists();
  const [editing, setEditing] = useState<string | null>(null);
  const edited = schedules.find((s) => s.id === editing);
  const act = useAct();
  const isOwn = (s: (typeof schedules)[number]) => ruleId !== null && s.owner?.id === ruleId;
  const groups = [
    { label: t("rules.sch.here"), list: schedules.filter((s) => isOwn(s) || (s.owner && s.id === value)) },
    { label: t("rules.sch.shared"), list: schedules.filter((s) => !s.owner && !s.builtin) },
    { label: t("rules.sch.builtins"), list: schedules.filter((s) => s.builtin) },
  ];
  const known = schedules.some((s) => s.id === value) || (value === "" && none !== undefined);
  const create = async (here: boolean) => {
    const body = blankSchedule(t(here ? "rules.sch.ownName" : "rules.sch.newName"), new Date());
    const owner = here && ruleId !== null ? { kind: "rule" as const, id: ruleId } : null;
    const res = await act(["schedules"], () => createSchedule({ ...body, owner }));
    if (!res) return;
    onChange(res.value.id);
    setEditing(res.value.id);
  };
  return (
    <>
      <select
        aria-label={label}
        className={known ? undefined : "bad"}
        value={known ? value : "gone"}
        onChange={(e) => {
          if (e.target.value === "+shared") void create(false);
          else if (e.target.value === "+here") void create(true);
          else onChange(e.target.value);
        }}
      >
        {none !== undefined && <option value="">{none}</option>}
        {!known && (
          <option value="gone" disabled>
            {t(value ? "rules.sch.gone" : "rules.sch.pick")}
          </option>
        )}
        {groups.map(
          (g) =>
            g.list.length > 0 && (
              <optgroup key={g.label} label={g.label}>
                {g.list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ),
        )}
        {can("createSchedule") && (
          <optgroup label={t("common.more")}>
            <option value="+shared">{t("rules.sch.addShared")}</option>
            {ruleId !== null && !schedules.some(isOwn) && <option value="+here">{t("rules.sch.addHere")}</option>}
          </optgroup>
        )}
      </select>
      {known && value && !bare && (
        <button type="button" className="lk lk-act" onClick={() => setEditing(value)}>
          {t("rules.sch.edit")}
        </button>
      )}
      {edited && <ScheduleDialog schedule={edited} onClose={() => setEditing(null)} />}
    </>
  );
}
