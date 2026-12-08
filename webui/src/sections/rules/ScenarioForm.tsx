import { useId } from "react";
import { useWord } from "../../core/i18n/useWord";
import type { Scenario } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { RefField } from "../../form/RefField";
import { Button } from "../../ui/Button";
import { Card, NumberInput } from "./parts";

const CAMERA = { "x-ref": { implements: ["vms.camera/1"] } };
const VALID = 30;
const RATE = 6;

interface Props {
  domainId: string;
  fresh: boolean;
  row: Scenario;
  /** Виды событий, которые понимают сценарии */
  kinds: readonly string[];
  onChange: (row: Scenario) => void;
  onSave: () => void;
  onClose: () => void;
}
export function ScenarioForm({ domainId, fresh, row, kinds, onChange, onSave, onClose }: Props) {
  const t = useT();
  const word = useWord();
  const id = useId();
  const { when, then } = row;
  const camera = (side: "when" | "then") => (
    <div>
      <label htmlFor={id + side}>{t(`rules.between.${side}`)}</label>
      <RefField
        id={id + side}
        schema={CAMERA}
        multiple={false}
        bad={false}
        self={{ uid: "", domainId }}
        value={row[side].deviceId ? [row[side].deviceId] : []}
        onChange={([deviceId = ""]) => onChange({ ...row, [side]: { ...row[side], deviceId } })}
      />
    </div>
  );
  const number = (label: string, value: number, max: number, set: (n: number) => void) => (
    <div>
      <label>{label}</label>
      <NumberInput label={label} value={value} min={1} max={max} onChange={set} />
    </div>
  );
  const ready = row.name.trim() !== "" && when.deviceId !== "" && then.deviceId !== "";
  return (
    <Card title={t(fresh ? "rules.between.new" : "rules.between.one")}>
      <div className="g2">
        <div>
          <label htmlFor={id}>{t("rules.between.name")}</label>
          <input id={id} type="text" value={row.name} onChange={(e) => onChange({ ...row, name: e.target.value })} />
        </div>
        {camera("when")}
        <div>
          <label htmlFor={`${id}k`}>{t("rules.between.event")}</label>
          <select
            id={`${id}k`}
            value={when.kind}
            onChange={(e) => onChange({ ...row, when: { ...when, kind: e.target.value } })}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {word(`rules.detect.${k}`, k)}
              </option>
            ))}
          </select>
        </div>
        {camera("then")}
        <div>
          <label htmlFor={`${id}a`}>{t("rules.between.action")}</label>
          <select
            id={`${id}a`}
            value={then.action}
            onChange={(e) => {
              const { deviceId, validForSec } = then;
              const rest = { deviceId, ...(validForSec !== undefined && { validForSec }) };
              onChange({
                ...row,
                then:
                  e.target.value === "output"
                    ? { ...rest, action: "output", port: 1 }
                    : { ...rest, action: "preset", n: 1 },
              });
            }}
          >
            <option value="preset">{t("rules.between.preset")}</option>
            <option value="output">{t("rules.between.output")}</option>
          </select>
        </div>
        {then.action === "preset"
          ? number(t("rules.between.presetN"), then.n ?? 1, 999, (n) => onChange({ ...row, then: { ...then, n } }))
          : number(t("rules.between.port"), then.port ?? 1, 999, (port) =>
              onChange({ ...row, then: { ...then, port } }),
            )}
        {number(t("rules.between.valid"), then.validForSec ?? VALID, 600, (validForSec) =>
          onChange({ ...row, then: { ...then, validForSec } }),
        )}
        {number(t("rules.between.rate"), row.ratePerMinute ?? RATE, 600, (ratePerMinute) =>
          onChange({ ...row, ratePerMinute }),
        )}
        <label className="chk">
          <input
            type="checkbox"
            checked={row.enabled !== false}
            onChange={(e) => onChange({ ...row, enabled: e.target.checked })}
          />{" "}
          {t("rules.between.enabled")}
        </label>
      </div>
      <div className="rl-foot">
        <Button small primary disabled={!ready} onClick={onSave}>
          {t("rules.between.apply")}
        </Button>{" "}
        <Button small onClick={onClose}>
          {t("common.cancel")}
        </Button>
      </div>
    </Card>
  );
}
