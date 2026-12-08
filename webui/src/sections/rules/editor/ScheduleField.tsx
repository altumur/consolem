import { useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { useNow } from "../../../core/now";
import { wallDate } from "../../../core/zone";
import { Button } from "../../../ui/Button";
import { plain } from "../model";
import { useLists } from "../queries";
import { isActive } from "../schedule/math";
import { ScheduleDialog } from "../schedule/ScheduleDialog";
import { useScheduleText } from "../schedule/useScheduleText";
import { usePage, useView } from "../view";
import type { FieldProps } from "./EventField";

/** Расписание события: любое, своё, общие, встроенные. */
export function ScheduleField({ field, match, words, onChange }: FieldProps) {
  const t = useT();
  const now = useNow(30_000);
  const { schedules, groups } = useLists();
  const { full } = useScheduleText();
  const { page } = usePage();
  const drafted = useView((s) => s.ownSchedules);
  const [open, setOpen] = useState(false);
  const id = plain(match[field.name]);
  const label = words.fields.label(field);
  const chosen = schedules.find((s) => s.id === id);
  const rule = page.type === "rule" ? page.id : "";
  const isOwn = (s: (typeof schedules)[number]) => (rule ? s.owner?.id === rule : drafted.includes(s.id));
  const lists = [
    { label: t("rules.sch.here"), list: schedules.filter((s) => isOwn(s) || (s.owner && s.id === id)) },
    { label: t("rules.sch.shared"), list: schedules.filter((s) => !s.owner && !s.builtin && !isOwn(s)) },
    { label: t("rules.sch.builtins"), list: schedules.filter((s) => s.builtin) },
  ];
  return (
    <>
      <div className="rl-f">
        <select aria-label={label} value={id} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">{t("rules.matchAnyN", { label })}</option>
          {id !== "" && !chosen && (
            <option value={id} disabled>
              {t("rules.sch.gone")}
            </option>
          )}
          {lists
            .filter((g) => g.list.length > 0)
            .map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>
      </div>
      {chosen && (
        <Button small onClick={() => setOpen(true)}>
          {t("rules.look")}
        </Button>
      )}
      {id !== "" && (
        <div className="sub rl-cond-sub">
          {chosen
            ? `${full(chosen)} · ${t(isActive(chosen, groups, wallDate(now)) ? "rules.nowOn" : "rules.nowOff")}`
            : t("rules.mf.scheduleGone")}
        </div>
      )}
      {open && chosen && (
        <ScheduleDialog schedule={chosen} from={{ type: "rule", id: rule }} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
