import { useState, type CSSProperties, type ReactNode } from "react";
import type { Schedule } from "../../core/api/gen/contract.schemas";
import { usePending } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Chevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { Marked } from "../../ui/Marked";
import { useLists } from "./queries";
import { isActive } from "./schedule/math";
import { usesOf } from "./schedule/uses";
import { useNow } from "../../core/now";
import { pageOption, type Page } from "../../core/nav/rulesPage";
import { usePage } from "./view";

interface RowProps {
  page: Page;
  icon: ReactNode;
  label: ReactNode;
  count?: number | undefined;
  tag?: string | undefined;
  level?: number;
  pending?: boolean;
  open?: boolean;
  onToggle?: () => void;
}
function Row({ page, icon, label, count, tag, level = 0, pending, open, onToggle }: RowProps) {
  const at = usePage();
  // Раскрытая строка «Расписания» ведёт на первое расписание: выбрано оно, а не строка
  const current = !open && pageOption(at.page) === pageOption(page);
  return (
    <div
      className={["n", current && "on", pending && "pending"].filter(Boolean).join(" ")}
      style={{ "--l": level } as CSSProperties}
      role="treeitem"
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
      <span className="n-meta">
        {tag !== undefined && <span className="sch-tn">{tag}</span>}
        <span className="n-cnt">{count === 0 ? null : count}</span>
        <span className="n-tail" />
        <span className="n-fav" />
        <span className="n-menu" />
      </span>
    </div>
  );
}

/** Обзор, режимы, расписания, «Между камерами». */
export function SpecialRows({ q }: { q: string }) {
  const t = useT();
  const { can } = useSystem();
  const { schedules, groups, modes } = useLists();
  const { page } = usePage();
  const inside = page.type === "schedule" || page.type === "days" || page.type === "newSchedule";
  const [shown, setShown] = useState<boolean | null>(null);
  const open = shown ?? (inside || q !== "");
  const first = schedules[0];
  const list = schedules.filter((s) => s.name.toLowerCase().includes(q));
  const match = (label: string) => label.toLowerCase().includes(q);
  return (
    <>
      {match(t("rules.overview")) && (
        <Row
          page={{ type: "overview" }}
          icon={<Icon name="layout-dashboard" size={18} />}
          label={t("rules.overview")}
        />
      )}
      {can("getModes") && match(t("rules.modes")) && (
        <Row
          page={{ type: "modes" }}
          icon={<Icon name="clock" size={18} />}
          label={t("rules.modes")}
          count={modes.length}
        />
      )}
      {can("listSchedules") && (match(t("rules.schedules")) || list.length > 0) && (
        <Row
          page={first ? { type: "schedule", id: first.id } : { type: "newSchedule", from: "" }}
          icon={<Icon name="calendar-days" size={18} />}
          label={t("rules.schedules")}
          count={schedules.length}
          open={open}
          onToggle={() => setShown(!open)}
        />
      )}
      {can("listSchedules") && open && list.map((s) => <ScheduleRow key={s.id} schedule={s} q={q} />)}
      {can("listDayGroups") && open && match(t("rules.days")) && (
        <Row
          page={{ type: "days" }}
          icon={<Icon name="wrench" size={18} />}
          label={t("rules.days")}
          count={groups.length}
          level={1}
        />
      )}
      {can("getScenarios") && match(t("rules.between")) && (
        <Row page={{ type: "between" }} icon={<Icon name="wrench" size={18} />} label={t("rules.between")} />
      )}
    </>
  );
}

function ScheduleRow({ schedule: s, q }: { schedule: Schedule; q: string }) {
  const t = useT();
  const { groups, rules, modes } = useLists();
  const now = useNow(30_000);
  const pending = usePending(s.id);
  const active = isActive(s, groups, new Date(now));
  const label = t(active ? "rules.sch.active" : "rules.sch.inactive");
  return (
    <Row
      page={{ type: "schedule", id: s.id }}
      level={1}
      icon={<span className={active ? "sch-dot" : "sch-dot off"} role="img" aria-label={label} title={label} />}
      label={<Marked text={s.name} q={q} />}
      pending={pending !== undefined}
      tag={
        pending
          ? t("delete.row", { n: Math.ceil(pending.leftMs / 1000) })
          : s.builtin
            ? t("rules.sch.builtin")
            : s.owner
              ? t("rules.sch.local")
              : undefined
      }
      count={usesOf(s.id, rules, modes).length}
    />
  );
}
