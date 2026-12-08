import { useState, type CSSProperties, type ReactNode } from "react";
import type { Schedule, ScheduleWrite } from "../../core/api/gen/contract.schemas";
import { usePending } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { wallDate } from "../../core/zone";
import { Chevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { useLists } from "./queries";
import { isActive } from "./schedule/math";
import { usesOf } from "./schedule/uses";
import { useNow } from "../../core/now";
import { pageOption, type Page } from "../../core/nav/rulesPage";
import { useScheduleText } from "./schedule/useScheduleText";
import { usePage, useView } from "./view";

interface RowProps {
  page: Page;
  icon: ReactNode;
  label: ReactNode;
  title?: string;
  count?: number | undefined;
  tag?: string | undefined;
  level?: number;
  pending?: boolean;
  open?: boolean;
  onToggle?: () => void;
}
function Row({ page, icon, label, title, count, tag, level = 0, pending, open, onToggle }: RowProps) {
  const at = usePage();
  // Раскрытая строка «Расписания» ведёт на первое расписание: выбрано оно, а не строка
  const current = !open && pageOption(at.page) === pageOption(page);
  return (
    <div
      className={["n", current && "on", pending && "pending"].filter(Boolean).join(" ")}
      style={{ "--l": level } as CSSProperties}
      role="treeitem"
      title={title}
      aria-selected={current}
      {...(onToggle && { "aria-expanded": open })}
      tabIndex={0}
      onClick={() => at.open(page)}
      onKeyDown={(e) => {
        if (e.key === "Enter") at.open(page);
        if (onToggle && e.key === (open ? "ArrowLeft" : "ArrowRight")) onToggle();
      }}
    >
      <span
        className="tw"
        onClick={(e) => {
          if (!onToggle) return;
          e.stopPropagation();
          onToggle();
        }}
      >
        {onToggle && <Chevron open={open ?? false} />}
      </span>
      <span className="ici">{icon}</span>
      <span className="nm">{label}</span>
      {tag !== undefined && <span className="sch-tn">{tag}</span>}
      <span className="n-meta">
        <span className="n-cnt">{count === 0 ? null : count}</span>
        <span className="n-tail" />
        <span className="n-fav" />
        <span className="n-menu" />
      </span>
    </div>
  );
}

/** Обзор, режимы, расписания, «Между камерами». */
export function SpecialRows() {
  const t = useT();
  const { can } = useSystem();
  const { schedules, groups, modes } = useLists();
  const { page } = usePage();
  const inside = page.type === "schedule" || page.type === "days" || page.type === "newSchedule";
  const [shown, setShown] = useState<boolean | null>(null);
  const open = shown ?? inside;
  const last = useView((s) => s.schedule);
  const first = schedules.find((s) => s.id === last) ?? schedules[0];
  const fresh = useView((s) => s.newSchedule);
  const list = [
    ...schedules.filter((s) => !s.owner && !s.builtin),
    null,
    ...schedules.filter((s) => s.owner),
    ...schedules.filter((s) => s.builtin),
  ];
  return (
    <>
      <Row page={{ type: "overview" }} icon={<Icon name="layout-dashboard" size={18} />} label={t("rules.overview")} />
      {can("getModes") && (
        <Row
          page={{ type: "modes" }}
          icon={<Icon name="clock" size={18} />}
          label={t("rules.modes")}
          count={modes.length}
        />
      )}
      {can("listSchedules") && (
        <Row
          page={first ? { type: "schedule", id: first.id } : { type: "newSchedule" }}
          icon={<Icon name="calendar-days" size={18} />}
          label={t("rules.schedules")}
          count={schedules.length}
          open={open}
          onToggle={() => setShown(!open)}
        />
      )}
      {can("listSchedules") &&
        open &&
        list.map((s) =>
          s ? (
            <SavedRow key={s.id} schedule={s} />
          ) : (
            fresh && <ScheduleRow key="new" page={{ type: "newSchedule" }} plan={fresh} tag={t("rules.sch.new")} />
          ),
        )}
      {can("listDayGroups") && open && (
        <Row
          page={{ type: "days" }}
          icon={<Icon name="wrench" size={18} />}
          label={t("rules.days")}
          count={groups.length}
          level={1}
        />
      )}
      {can("getScenarios") && (
        <Row page={{ type: "between" }} icon={<Icon name="wrench" size={18} />} label={t("rules.between")} />
      )}
    </>
  );
}

interface PlanProps {
  page: Page;
  plan: ScheduleWrite;
  tag?: string | undefined;
  count?: number;
  pending?: boolean;
}
function ScheduleRow({ plan: s, ...row }: PlanProps) {
  const t = useT();
  const { groups } = useLists();
  const { full } = useScheduleText();
  const active = isActive(s, groups, wallDate(useNow(30_000)));
  const label = t(active ? "rules.sch.active" : "rules.sch.inactive");
  return (
    <Row
      {...row}
      level={1}
      icon={<span className={active ? "sch-dot" : "sch-dot off"} role="img" aria-label={label} />}
      label={s.name}
      title={[s.name, full(s), label].join("\n")}
    />
  );
}
function SavedRow({ schedule: s }: { schedule: Schedule }) {
  const t = useT();
  const { rules, modes } = useLists();
  const pending = usePending(s.id) !== undefined;
  const tag = pending ? "deleting" : s.owner ? "local" : s.builtin ? "builtin" : null;
  return (
    <ScheduleRow
      page={{ type: "schedule", id: s.id }}
      plan={s}
      pending={pending}
      tag={tag ? t(`rules.sch.${tag}`) : undefined}
      count={usesOf(s.id, rules, modes).length}
    />
  );
}
