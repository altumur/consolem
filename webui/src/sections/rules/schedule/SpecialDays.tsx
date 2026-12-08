import type { DayGroup, ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { moved } from "../model";
import { Card, IconButton } from "../parts";
import { useLists } from "../queries";
import { usePage } from "../view";
import { DAYS } from "./days";
import { IntervalRows } from "./IntervalRows";
import { groupHits, nextDays } from "./math";
import { useScheduleText } from "./useScheduleText";
import type { EditorProps } from "./edit";

type Override = ScheduleWrite["overrides"][number];
const SHADOW_DAYS = 60;

/** Группа выше в списке содержит все те же даты: эта не действует никогда. */
function shadow(list: readonly Override[], n: number, groups: readonly DayGroup[], now: Date): DayGroup | undefined {
  const group = (o: Override | undefined) => groups.find((g) => g.id === o?.dayGroupId);
  const own = group(list[n]);
  const days = own ? nextDays(own, SHADOW_DAYS, now) : [];
  if (!days.length) return undefined;
  return list
    .slice(0, n)
    .map(group)
    .find((g) => days.every((d) => groupHits(g, d)));
}

/** «В особые дни»: что расписание делает в праздники. Порядок строк — приоритет. */
export function SpecialDays({ schedule, now, onChange }: EditorProps) {
  const t = useT();
  const { groups } = useLists();
  const { open } = usePage();
  const list = schedule.overrides;
  const rest = groups.filter((g) => !list.some((o) => o.dayGroupId === g.id));
  const set = (overrides: Override[]) => onChange?.({ ...schedule, overrides });
  const link = (label: string) => (
    <button type="button" className="lk lk-act" onClick={() => open({ type: "days" })}>
      {label}
    </button>
  );
  return (
    <Card title={t("rules.special")}>
      <p className="sub">
        {t("rules.special.hint")} {link(t("rules.days"))}
      </p>
      {list.map((o, i) => {
        const hidden = shadow(list, i, groups, now);
        return (
          <div className="sch-ovr" key={o.dayGroupId}>
            <Row
              id={o.dayGroupId}
              override={o}
              schedule={schedule}
              now={now}
              onPick={onChange && ((next) => set(next ? list.with(i, next) : list.toSpliced(i, 1)))}
              move={onChange && { up: i > 0, down: i < list.length - 1, by: (d) => set(moved(list, i, d)) }}
            />
            {o.mode === "custom" && (
              <IntervalRows
                schedule={schedule}
                onChange={onChange}
                rows={[{ at: { list: "overrides", n: i }, label: t("rules.special.these") }]}
              />
            )}
            {hidden && (
              <p className="sub">
                <span className="sch-warn">{t("rules.special.hidden", { name: hidden.name })}</span>
              </p>
            )}
          </div>
        );
      })}
      {rest.map((g) => (
        <div className="sch-ovr" key={g.id}>
          <Row
            id={g.id}
            override={null}
            schedule={schedule}
            now={now}
            onPick={onChange && ((next) => next && set([...list, next]))}
            move={null}
          />
        </div>
      ))}
      {!groups.length && <p className="sub">{t("rules.special.empty")}</p>}
      <p className="sub">{t("rules.special.order")}</p>
      <div className="rl-foot">{link(t("rules.special.edit"))}</div>
    </Card>
  );
}

interface RowProps {
  id: string;
  override: Override | null;
  schedule: ScheduleWrite;
  now: Date;
  onPick: ((next: Override | null) => void) | null;
  move: { up: boolean; down: boolean; by: (d: number) => void } | null;
}
function Row({ id, override: o, schedule, now, onPick, move }: RowProps) {
  const t = useT();
  const text = useScheduleText();
  const { groups } = useLists();
  const { open } = usePage();
  const group = groups.find((g) => g.id === id);
  const modes = (["none", "full", "same", "custom"] as const).filter((m) => m !== "same" || schedule.kind === "week");
  const pick = (value: string) => {
    const mode = modes.find((m) => m === value);
    if (!mode) onPick?.(null);
    else
      onPick?.({
        dayGroupId: id,
        mode,
        ...(mode === "same" && { dow: o?.dow ?? 6 }),
        ...(mode === "custom" && { intervals: o?.intervals?.length ? o.intervals : [["09:00", "15:00"]] }),
      });
  };
  const name = group?.name ?? t("rules.days.gone");
  return (
    <div className="rl-row">
      <div className="rl-f sch-og">
        <b>{name}</b>
        <span className="sub">
          {group
            ? t("rules.special.next", { list: nextDays(group, 3, now).map(text.shortDate).join(", ") || "—" })
            : t("rules.special.gone")}
        </span>
      </div>
      <div className="rl-f">
        <select
          aria-label={t("rules.special.what", { name })}
          value={o?.mode ?? ""}
          disabled={!onPick}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">{t("rules.special.usual", { kind: schedule.kind })}</option>
          {modes.map((m) => (
            <option key={m} value={m}>
              {t(`rules.special.${m}`)}
            </option>
          ))}
        </select>
      </div>
      {o?.mode === "same" && (
        <div className="rl-f sch-f-s">
          <select
            aria-label={t("rules.special.dow")}
            value={o.dow ?? 1}
            disabled={!onPick}
            onChange={(e) => onPick?.({ ...o, dow: Number(e.target.value) })}
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {text.dow(d)}
              </option>
            ))}
          </select>
        </div>
      )}
      {move && (
        <>
          <IconButton icon="arrow-up" label={t("rules.up")} disabled={!move.up} onClick={() => move.by(-1)} />
          <IconButton icon="arrow-down" label={t("rules.down")} disabled={!move.down} onClick={() => move.by(1)} />
        </>
      )}
      {group && (
        <button type="button" className="lk lk-act sch-og-l" onClick={() => open({ type: "days" })}>
          {t("rules.special.dates")}
        </button>
      )}
    </div>
  );
}
