import { useState } from "react";
import type { ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { wallNow } from "../../../core/zone";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useLists } from "../queries";
import { blankSchedule } from "../../../core/schedules";
import { useView, view } from "../view";
import { writeOf } from "./math";
import { ScheduleDialog } from "./ScheduleDialog";

interface ScheduleSelectProps {
  label: string;
  value: string;
  /** Правило, у которого бывает своё расписание; id — null у нового правила */
  rule?: { id: string | null; name: string };
  onChange: (id: string) => void;
}
/** Выбор расписания: своё, общие, встроенные; новое — прямо отсюда. */
export function ScheduleSelect({ label, value, rule, onChange }: ScheduleSelectProps) {
  const t = useT();
  const { can } = useSystem();
  const { schedules } = useLists();
  const drafted = useView((s) => s.ownSchedules);
  const [creating, setCreating] = useState<{ here: boolean; first: ScheduleWrite } | null>(null);
  const isOwn = (s: (typeof schedules)[number]) =>
    !!rule && (rule.id === null ? drafted.includes(s.id) : s.owner?.id === rule.id);
  const here = schedules.filter((s) => isOwn(s) || (s.owner && s.id === value));
  const groups = [
    { label: t("rules.sch.here"), list: here },
    { label: t("rules.sch.shared"), list: schedules.filter((s) => !s.owner && !s.builtin && !isOwn(s)) },
    { label: t("rules.sch.builtins"), list: schedules.filter((s) => s.builtin) },
  ];
  const known = schedules.find((s) => s.id === value);
  const create = (own: boolean) => {
    const blank = blankSchedule(t("rules.sch.newName"), wallNow());
    if (!own) {
      setCreating({ here: false, first: blank });
      return;
    }
    const body =
      known?.builtin === false ? writeOf(known) : known?.kind === "always" ? { ...blank, kind: known.kind } : blank;
    const owner = rule?.id ? { kind: "rule" as const, id: rule.id } : null;
    setCreating({ here: true, first: { ...body, name: t("rules.sch.ownName", { name: rule?.name ?? "" }), owner } });
  };
  return (
    <>
      <select
        aria-label={label}
        className={known ? undefined : "bad"}
        value={known ? value : "gone"}
        onChange={(e) => {
          if (e.target.value === "+shared") create(false);
          else if (e.target.value === "+here") create(true);
          else onChange(e.target.value);
        }}
      >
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
            {rule && !schedules.some(isOwn) && <option value="+here">{t("rules.sch.addHere")}</option>}
          </optgroup>
        )}
      </select>
      {creating && (
        <ScheduleDialog
          schedule={null}
          first={creating.first}
          onSaved={(s) => {
            // Правила ещё нет: владельца расписание получит, когда правило создадут
            if (creating.here && rule?.id === null) view.setState((v) => ({ ownSchedules: [...v.ownSchedules, s.id] }));
            onChange(s.id);
          }}
          onClose={() => setCreating(null)}
        />
      )}
    </>
  );
}
