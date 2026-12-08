import type { Rule } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";

const SHOWN = 5;
export function NameList({ rules }: { rules: readonly Rule[] }) {
  const t = useT();
  return (
    <ul className="bk-del">
      {rules.slice(0, SHOWN).map((r) => (
        <li key={r.id}>{`«${r.name}»`}</li>
      ))}
      {rules.length > SHOWN && <li>{t("rules.andMore", { n: rules.length - SHOWN })}</li>}
    </ul>
  );
}
