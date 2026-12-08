import { useState, type ReactNode } from "react";
import { createSchedule, deleteSchedule } from "../../../core/api/gen/contract";
import type { Schedule, ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { useNow } from "../../../core/now";
import { wallDate } from "../../../core/zone";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Dialog } from "../../../ui/Dialog";
import { toast } from "../../../ui/toasts";
import { SCHEDULE_KEYS, useAct, useLists } from "../queries";
import { MainCard } from "./MainCard";
import { addDays, daySpans, scheduleError } from "./math";
import { SpecialDays } from "./SpecialDays";
import { undoKeys, useScheduleDraft } from "./useScheduleDraft";
import { useScheduleText } from "./useScheduleText";
import { ValidCard } from "./ValidCard";

/** Расписание словами, без особых дней. */
export function ScheduleText({ schedule }: { schedule: Schedule }) {
  return useScheduleText().base(schedule);
}

const YEAR = 400;
/** children — только когда расписание не действует ни в один день. */
export function NeverActive({ schedule, children }: { schedule: Schedule; children: ReactNode }) {
  const { groups } = useLists();
  const today = wallDate(useNow(60_000));
  const works = Array.from({ length: YEAR }, (_, i) => addDays(today, i)).some(
    (d) => daySpans(schedule, groups, d).length > 0,
  );
  return schedule.kind === "never" || !works ? children : null;
}

interface NewProps {
  first: ScheduleWrite;
  onDone: (id: string | null) => void;
}
/** Новое расписание там, где оно понадобилось: пишется по «Создать». */
export function NewSchedule({ first, onDone }: NewProps) {
  const t = useT();
  const act = useAct();
  const now = wallDate(useNow(30_000));
  const { draft } = useScheduleDraft(null, first);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const s = draft.value;
  const error = scheduleError(s);
  const close = () => {
    if (JSON.stringify(s) === JSON.stringify(first)) onDone(null);
    else setAsking(true);
  };
  const create = async () => {
    setBusy(true);
    const made = await act(SCHEDULE_KEYS, () => createSchedule({ ...s, name: s.name.trim() }));
    setBusy(false);
    if (!made) return;
    const { id, name, version } = made.value;
    onDone(id);
    toast(t("rules.sch.made", { name }), {
      label: t("common.undo"),
      run: () => void act(SCHEDULE_KEYS, () => deleteSchedule(id, ifMatch(version))),
    });
  };
  return (
    <>
      <Dialog
        wide
        title={`${t("rules.sch.newName")} «${s.name || t("rules.sch.noName")}»`}
        onClose={close}
        foot={
          <>
            <span className="tfoot-gap" />
            <Button onClick={close}>{t("common.cancel")}</Button>
            <Button
              primary
              busy={busy}
              disabled={error !== null}
              title={error ? t(`rules.sch.error.${error}`) : undefined}
              onClick={() => void create()}
            >
              {t("rules.sch.create")}
            </Button>
          </>
        }
      >
        <div className="sch-ed" onKeyDown={undoKeys(draft)}>
          <MainCard schedule={s} now={now} steps={draft} builtin={false} focusName={false} onChange={draft.set} />
          <SpecialDays schedule={s} now={now} onChange={draft.set} />
          <ValidCard valid={s.valid} onChange={(valid) => draft.set({ ...s, valid })} />
        </div>
      </Dialog>
      {asking && (
        <Confirm
          danger
          title={t("rules.sch.drop")}
          action={t("rules.sch.dropDo")}
          onConfirm={() => onDone(null)}
          onClose={() => setAsking(false)}
        >
          <p>{t("rules.sch.dropText", { name: s.name })}</p>
        </Confirm>
      )}
    </>
  );
}
