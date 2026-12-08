import { useState } from "react";
import { putSchedule } from "../../../core/api/gen/contract";
import type { Schedule } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { usePending } from "../../../core/deletion/deletion";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Dialog } from "../../../ui/Dialog";
import { toast } from "../../../ui/toasts";
import { SCHEDULE_KEYS, useAct, useLists } from "../queries";
import { useNow } from "../../../core/now";
import { MainCard } from "./MainCard";
import { scheduleError, writeOf } from "./math";
import { SpecialDays } from "./SpecialDays";
import { undoKeys, useScheduleDraft } from "./useScheduleDraft";
import { usesOf } from "./uses";
import { ValidCard } from "./ValidCard";

/** Расписание в окне, прямо из правила: черновик правила остаётся на странице. */
export function ScheduleDialog({ schedule, onClose }: { schedule: Schedule; onClose: () => void }) {
  const t = useT();
  const { can } = useSystem();
  const { rules, modes } = useLists();
  const act = useAct();
  const now = new Date(useNow(30_000));
  const pending = usePending(schedule.id);
  const { draft, dirty } = useScheduleDraft(schedule, writeOf(schedule));
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const s = draft.value;
  const { builtin } = schedule;
  const editable = !builtin && !pending && can("putSchedule");
  const onChange = editable ? draft.set : null;
  const error = scheduleError(s);
  const uses = usesOf(schedule.id, rules, modes);
  const close = () => (dirty ? setAsking(true) : onClose());
  const save = async () => {
    setBusy(true);
    const body = { ...s, name: s.name.trim() };
    const res = await act(SCHEDULE_KEYS, () => putSchedule(schedule.id, body, ifMatch(schedule.version)));
    setBusy(false);
    if (!res) return;
    onClose();
    toast(t("rules.sch.saved", { name: res.value.name }), {
      label: t("common.undo"),
      run: () => void act(SCHEDULE_KEYS, () => putSchedule(schedule.id, writeOf(schedule), ifMatch(res.value.version))),
    });
  };
  return (
    <>
      <Dialog
        wide
        title={`${t("rules.sch")} «${s.name || t("rules.sch.noName")}»`}
        onClose={close}
        foot={
          <>
            <Button onClick={close}>{t(editable ? "common.cancel" : "common.close")}</Button>
            {editable && (
              <Button
                primary
                busy={busy}
                disabled={!dirty || error !== null}
                title={error ? t(`rules.sch.error.${error}`) : undefined}
                onClick={() => void save()}
              >
                {t("rules.sch.save")}
              </Button>
            )}
          </>
        }
      >
        <div className="sch-ed" onKeyDown={undoKeys(draft)}>
          {builtin && <div className="nt">{t("rules.sch.builtinNote")}</div>}
          {editable && !s.owner && uses.length > 0 && (
            <div className="nt">
              {t("rules.sch.sharedNote", { n: uses.length, list: uses.map((u) => `«${u.name}»`).join(", ") })}
            </div>
          )}
          <MainCard schedule={s} now={now} steps={draft} builtin={builtin} onChange={onChange} />
          <SpecialDays schedule={s} now={now} onChange={onChange} />
          <ValidCard
            from={s.valid.from}
            to={s.valid.to}
            onChange={onChange && ((valid) => onChange({ ...s, valid }))}
          />
        </div>
      </Dialog>
      {asking && (
        <Confirm
          danger
          title={t("rules.sch.close")}
          action={t("rules.sch.closeDo")}
          onConfirm={onClose}
          onClose={() => setAsking(false)}
        >
          <p>{t("rules.sch.closeText", { name: s.name })}</p>
        </Confirm>
      )}
    </>
  );
}
