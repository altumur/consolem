import { useState } from "react";
import { createSchedule, deleteSchedule, putSchedule } from "../../../core/api/gen/contract";
import type { Schedule } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { usePending } from "../../../core/deletion/deletion";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { nav } from "../../../core/nav/nav";
import { Button } from "../../../ui/Button";
import { ButtonChevron } from "../../../ui/Chevron";
import { Icon } from "../../../ui/Icon";
import { Menu, type MenuEntry } from "../../../ui/Menu";
import { toast } from "../../../ui/toasts";
import { Card, LeaveGuard, PageHead } from "../parts";
import { SCHEDULE_KEYS, useAct, useLists } from "../queries";
import { useNow } from "../../../core/now";
import { pagePlace } from "../../../core/nav/rulesPage";
import { usePage } from "../view";
import { CalendarCard } from "./CalendarCard";
import { DeleteSchedule } from "./DeleteSchedule";
import { MainCard } from "./MainCard";
import { blankSchedule } from "../../../core/schedules";
import { isActive, NAME_MAX, scheduleError, writeOf } from "./math";
import { SpecialDays } from "./SpecialDays";
import { undoKeys, useScheduleDraft } from "./useScheduleDraft";
import { useScheduleText } from "./useScheduleText";
import { usesOf } from "./uses";
import { ValidCard } from "./ValidCard";

interface Props {
  /** null — новое */
  schedule: Schedule | null;
  /** Расписание, которое дублируют */
  copy?: Schedule | undefined;
}
/** Страница расписания: черновик до «Сохранить». */
export function SchedulePage({ schedule, copy }: Props) {
  const t = useT();
  const text = useScheduleText();
  const { can } = useSystem();
  const { groups, rules } = useLists();
  const { open } = usePage();
  const act = useAct();
  const now = new Date(useNow(30_000));
  const pending = usePending(schedule?.id ?? "");
  const [first] = useState(() => {
    if (schedule) return writeOf(schedule);
    const blank = blankSchedule(t("rules.sch.newName"), new Date());
    if (!copy) return blank;
    const suffix = t("rules.copyName", { name: "" });
    const name = copy.name.slice(0, NAME_MAX - suffix.length) + suffix;
    return { ...writeOf(copy), name, owner: null, ...(copy.kind === "never" && { kind: "week" as const }) };
  });
  const { draft, base, setBase, dirty } = useScheduleDraft(schedule, first);
  const s = draft.value;
  const saved = base && writeOf(base);
  const builtin = schedule?.builtin ?? false;
  const editable = !builtin && !pending && can(schedule ? "putSchedule" : "createSchedule");
  const onChange = editable ? draft.set : null;
  const error = scheduleError(s);
  const [deleting, setDeleting] = useState(false);

  const save = async (body = s) => {
    const clean = { ...body, name: body.name.trim() };
    const res = await act(SCHEDULE_KEYS, () =>
      base ? putSchedule(base.id, clean, ifMatch(base.version)) : createSchedule(clean),
    );
    if (!res) return;
    const { value } = res;
    const undo = () =>
      void act<unknown>(SCHEDULE_KEYS, () =>
        base
          ? putSchedule(value.id, writeOf(base), ifMatch(value.version))
          : deleteSchedule(value.id, ifMatch(value.version)),
      );
    toast(t("rules.sch.saved", { name: value.name }), { label: t("common.undo"), run: undo });
    nav.setState({ guard: null });
    if (base) {
      setBase(value);
      draft.reset(writeOf(value));
    } else nav.getState().go(pagePlace({ type: "schedule", id: value.id }));
  };
  const cancel = () => {
    if (saved) draft.reset(saved);
    else {
      nav.setState({ guard: null });
      open({ type: "overview" });
    }
  };
  const share = async () => {
    if (base) await save({ ...writeOf(base), owner: null });
  };
  const owner = s.owner && (rules.find((r) => r.id === s.owner?.id)?.name ?? t("rules.goneRule"));
  const more: MenuEntry[] = schedule
    ? [
        ...(can("createSchedule")
          ? [
              {
                id: "copy",
                label: t("rules.duplicate"),
                onPick: () => open({ type: "newSchedule", from: schedule.id }),
              },
            ]
          : []),
        ...(editable && s.owner && !dirty
          ? [{ id: "share", label: t("rules.sch.share"), onPick: () => void share() }]
          : []),
        ...(editable && can("deleteSchedule")
          ? [
              { id: "gap", gap: true as const },
              { id: "delete", label: t("rules.delete"), danger: true, onPick: () => setDeleting(true) },
            ]
          : []),
      ]
    : [];
  const active = isActive(s, groups, now);
  return (
    <>
      <PageHead
        under={t("rules.schedules")}
        title={
          <>
            {s.name || t("rules.sch.noName")}{" "}
            {(dirty || builtin) && (
              <span className="draft-chip rl-chip">
                {t(builtin ? "rules.sch.builtin" : base ? "rules.sch.unsaved" : "rules.sch.unsavedNew")}
              </span>
            )}
          </>
        }
        sub={t("rules.sch.sub", { text: text.full(s), active: active ? "yes" : "no" })}
        actions={
          <>
            {can("createSchedule") && (
              <Button onClick={() => open({ type: "newSchedule", from: "" })}>
                <Icon name="plus" />
                {t("rules.sch")}
              </Button>
            )}
            {editable && (
              <>
                <Button disabled={!dirty} onClick={cancel}>
                  {t(base ? "rules.sch.cancel" : "rules.sch.drop.new")}
                </Button>
                <Button
                  primary
                  disabled={!dirty || error !== null}
                  title={error ? t(`rules.sch.error.${error}`) : undefined}
                  onClick={() => void save()}
                >
                  {t(base ? "rules.sch.save" : "rules.sch.create")}
                </Button>
              </>
            )}
            {more.length > 0 && (
              <Menu
                items={more}
                button={
                  <button type="button" className="btn">
                    {t("common.more")}
                    <ButtonChevron />
                  </button>
                }
              />
            )}
          </>
        }
      />
      <div className="sc" onKeyDown={undoKeys(draft)}>
        <div className="sch-ed">
          {dirty && error && (
            <div className="nt err" role="alert">
              {t(`rules.sch.error.${error}`)}
            </div>
          )}
          {builtin && <div className="nt">{t("rules.sch.builtinNote")}</div>}
          {pending && <div className="nt err">{t("rules.sch.pending")}</div>}
          {owner && <div className="nt">{t("rules.sch.localNote", { name: owner })}</div>}
          <MainCard schedule={s} now={now} steps={draft} builtin={builtin} onChange={onChange} />
          <SpecialDays schedule={s} now={now} onChange={onChange} />
          <CalendarCard schedule={s} now={now} />
          <ValidCard
            from={s.valid.from}
            to={s.valid.to}
            onChange={onChange && ((valid) => onChange({ ...s, valid }))}
          />
          {schedule && <UsesCard id={schedule.id} />}
        </div>
      </div>
      <LeaveGuard dirty={dirty && editable} />
      {deleting && schedule && <DeleteSchedule schedule={schedule} onClose={() => setDeleting(false)} />}
    </>
  );
}

function UsesCard({ id }: { id: string }) {
  const t = useT();
  const { rules, modes } = useLists();
  const { open } = usePage();
  const uses = usesOf(id, rules, modes);
  return (
    <Card title={t("rules.uses")}>
      {(["mode", "rule"] as const).map((type) => {
        const list = uses.filter((u) => u.type === type);
        return (
          list.length > 0 && (
            <div className="sch-use" key={type}>
              <b>{t(`rules.uses.${type}`)}</b>
              {list.map((u) => (
                <span key={u.id}>
                  {" "}
                  <button
                    type="button"
                    className="lk"
                    onClick={() => open(type === "mode" ? { type: "modes" } : { type: "rule", id: u.id })}
                  >
                    {u.name}
                  </button>
                </span>
              ))}
            </div>
          )
        );
      })}
      <p className="sub">{t(uses.length ? "rules.uses.hint" : "rules.uses.none")}</p>
    </Card>
  );
}
