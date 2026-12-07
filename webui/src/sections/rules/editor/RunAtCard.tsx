import { useQuery } from "@tanstack/react-query";
import type { RuleContent } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { referenceQuery } from "../../../core/kinds/queries";
import { Card, NumberInput } from "../parts";
import { DAYS } from "../schedule/days";

interface Props {
  content: RuleContent;
  error: string | undefined;
  onChange: (content: RuleContent) => void;
}
/** «Запуск»: по времени или вручную. */
export function RunAtCard({ content: c, error, onChange }: Props) {
  const t = useT();
  const every = useQuery(referenceQuery).data?.ruleFeatures?.includes("every") ?? false;
  const at = c.runAt;
  if (c.start === "manual" || !at)
    return (
      <Card title={t("rules.start")} error={error}>
        <p className="sub">{t("rules.start.manualHint")}</p>
      </Card>
    );
  const set = (next: Partial<typeof at>) => onChange({ ...c, runAt: { ...at, ...next } });
  const setEvery = (everyMin: number | null) => {
    const { days, time, randomShift } = at;
    onChange({
      ...c,
      runAt: { days, time, ...(everyMin !== null && { everyMin, ...(randomShift && { randomShift }) }) },
    });
  };
  return (
    <Card title={t("rules.start")} error={error}>
      <div className="rl-row">
        <div className="pf-chips" role="group" aria-label={t("rules.start.days")}>
          {DAYS.map((d) => {
            const on = at.days.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                className={on ? "pf-chip on" : "pf-chip"}
                onClick={() =>
                  set({ days: on ? at.days.filter((x) => x !== d) : [...at.days, d].sort((a, b) => a - b) })
                }
              >
                {t(`rules.dow.${d}`)}
              </button>
            );
          })}
        </div>
        <div className="rl-f">
          <input
            type="time"
            aria-label={t("rules.start.time")}
            value={at.time}
            onChange={(e) => set({ time: e.target.value })}
          />
        </div>
      </div>
      {every && (
        <>
          <label className="rl-flag">
            <input
              type="checkbox"
              checked={at.everyMin !== undefined}
              onChange={() => setEvery(at.everyMin === undefined ? 60 : null)}
            />{" "}
            {t("rules.start.repeat")}
          </label>
          {at.everyMin !== undefined && (
            <div className="rl-foot">
              <span className="rl-win">
                {t("rules.start.each")}
                <NumberInput
                  label={t("rules.start.repeat")}
                  min={1}
                  max={10080}
                  value={at.everyMin}
                  onChange={(everyMin) => set({ everyMin })}
                />
                {t("rules.min")}
              </span>
              <label className="rl-flag">
                <input
                  type="checkbox"
                  checked={at.randomShift ?? false}
                  onChange={() => set({ randomShift: !at.randomShift })}
                />{" "}
                {t("rules.start.random")}
              </label>
            </div>
          )}
        </>
      )}
      <p className="sub">{t("rules.start.hint")}</p>
    </Card>
  );
}
