import { useT } from "../../../core/i18n/I18n";
import { Card } from "../parts";

interface Props {
  from: string;
  to: string;
  onChange: ((valid: { from: string; to: string }) => void) | null;
}
/** Срок действия расписания. */
export function ValidCard({ from, to, onChange }: Props) {
  const t = useT();
  const input = (name: "from" | "to") => (
    <div>
      <label htmlFor={`rules-valid-${name}`}>{t(`rules.valid.${name}`)}</label>
      <input
        id={`rules-valid-${name}`}
        type="date"
        value={name === "from" ? from : to}
        disabled={!onChange}
        onChange={(e) => onChange?.({ from, to, [name]: e.target.value })}
      />
    </div>
  );
  return (
    <Card title={t("rules.valid")}>
      <div className="g">
        {input("from")}
        {input("to")}
      </div>
      <p className="sub">{t("rules.valid.hint")}</p>
    </Card>
  );
}
