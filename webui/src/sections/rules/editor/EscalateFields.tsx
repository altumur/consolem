import type { RuleEscalate } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { IconButton, NumberInput } from "../parts";
import { RoleSelect } from "./RoleSelect";

const LEVELS_MAX = 5;

/** Эскалация: кому сообщить, как и сколько ждать до следующего уровня. */
export function EscalateFields({ step, onChange }: { step: RuleEscalate; onChange: (s: RuleEscalate) => void }) {
  const t = useT();
  const { levels } = step;
  const set = (next: RuleEscalate["levels"]) => onChange({ ...step, levels: next });
  return (
    <div className="rl-lv">
      {levels.map((level, i) => (
        <div className="rl-lvr" key={i} role="group" aria-label={t("rules.esc.level", { n: i + 1 })}>
          <span className="rl-n">{i + 1}</span>
          <RoleSelect
            label={t("rules.aria.escRole", { n: i + 1 })}
            value={level.roleId}
            onChange={(roleId) => set(levels.with(i, { ...level, roleId }))}
          />
          <div className="rl-f">
            <select
              aria-label={t("rules.aria.escVia", { n: i + 1 })}
              value={level.via}
              onChange={(e) => set(levels.with(i, { ...level, via: e.target.value as typeof level.via }))}
            >
              {(["client", "tg", "email"] as const).map((v) => (
                <option key={v} value={v}>
                  {t(`rules.via.${v}`)}
                </option>
              ))}
            </select>
          </div>
          {i < levels.length - 1 && (
            <div className="rl-f rl-dflt">
              {t("rules.esc.wait")}{" "}
              <NumberInput
                label={t("rules.esc.waitMin")}
                min={1}
                max={120}
                free
                value={level.waitMin}
                onChange={(waitMin) => set(levels.with(i, { ...level, waitMin }))}
              />{" "}
              {t("rules.min")}
            </div>
          )}
          <IconButton
            icon="x"
            label={t("rules.esc.remove", { n: i + 1 })}
            tip={t("rules.esc.removeLevel")}
            disabled={levels.length === 1}
            onClick={() => set(levels.toSpliced(i, 1))}
          />
        </div>
      ))}
      <div className="rl-lvr">
        <Button
          small
          disabled={levels.length >= LEVELS_MAX}
          onClick={() => set([...levels, { roleId: null, via: "client", waitMin: 5 }])}
        >
          {t("rules.esc.add")}
        </Button>
        <div className="rl-f rl-dflt">
          <select
            aria-label={t("rules.aria.escStop")}
            value={step.stop}
            onChange={(e) => onChange({ ...step, stop: e.target.value === "reset" ? "reset" : "ack" })}
          >
            <option value="ack">{t("rules.esc.stop.ack")}</option>
            <option value="reset">{t("rules.esc.stop.reset")}</option>
          </select>
        </div>
      </div>
    </div>
  );
}
