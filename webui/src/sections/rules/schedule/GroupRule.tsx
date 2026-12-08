import { useIntl } from "react-intl";
import type { DayGroupWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { IconButton } from "../parts";
import { DAYS, MONTHS } from "./days";

type Rule = DayGroupWrite["rules"][number];
const NTH = ["1", "2", "3", "4", "last"] as const;
// Любая неделя, которая начинается с понедельника: нужны только названия дней
const MONDAY = { y: 2024, m: 0 };

interface Props {
  rule: Rule;
  onChange: ((next: Rule | null) => void) | null;
}
/** Строка группы особых дней: период или «второе воскресенье мая». */
export function GroupRule({ rule: r, onChange }: Props) {
  const t = useT();
  const intl = useIntl();
  const disabled = !onChange;
  const set = (next: Partial<Rule>) => onChange?.({ ...r, ...next });
  const drop = onChange && <IconButton icon="x" label={t("rules.days.drop")} onClick={() => onChange(null)} />;
  if (r.type === "ord")
    return (
      <div className="rl-row">
        <div className="rl-f">
          <select
            aria-label={t("rules.days.nth")}
            value={String(r.nth ?? 1)}
            disabled={disabled}
            onChange={(e) => set({ nth: e.target.value === "last" ? "last" : Number(e.target.value) })}
          >
            {NTH.map((n) => (
              <option key={n} value={n}>
                {t(`rules.days.nth.${n}`, { dow: String(r.dow ?? 1) })}
              </option>
            ))}
          </select>
        </div>
        <div className="rl-f">
          <select
            aria-label={t("rules.days.dow")}
            value={r.dow ?? 1}
            disabled={disabled}
            onChange={(e) => set({ dow: Number(e.target.value) })}
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {intl.formatDate(new Date(MONDAY.y, MONDAY.m, d), { weekday: "long" })}
              </option>
            ))}
          </select>
        </div>
        <div className="rl-f">
          <select
            aria-label={t("rules.days.month")}
            value={r.month ?? 0}
            disabled={disabled}
            onChange={(e) => set({ month: Number(e.target.value) })}
          >
            <option value={0}>{t("rules.days.everyMonth")}</option>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {intl.formatDate(new Date(MONDAY.y, m - 1, 1), { month: "long" })}
              </option>
            ))}
          </select>
        </div>
        {drop}
      </div>
    );
  const from = r.from ?? "";
  return (
    <div className="rl-row">
      <div className="rl-f sch-f-d">
        <input
          type="date"
          aria-label={t("rules.valid.from")}
          defaultValue={from}
          disabled={disabled}
          onBlur={(e) => {
            const next = e.target.value;
            if (next && next !== from) set({ from: next, ...(r.to && r.to < next && { to: "" }) });
          }}
        />
      </div>
      <span>–</span>
      <div className="rl-f sch-f-d">
        <input
          type="date"
          aria-label={t("rules.valid.to")}
          min={from}
          defaultValue={r.to ?? ""}
          disabled={disabled}
          onBlur={(e) => {
            if (e.target.value !== (r.to ?? "")) set({ to: e.target.value });
          }}
        />
      </div>
      <label className="rl-flag" style={{ margin: 0 }}>
        <input
          type="checkbox"
          checked={r.yearly ?? false}
          disabled={disabled}
          onChange={(e) => set({ yearly: e.target.checked })}
        />{" "}
        {t("rules.days.yearly")}
      </label>
      {drop}
    </div>
  );
}
