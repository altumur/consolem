import type { Rule } from "../../../core/api/gen/contract.schemas";
import type { useT } from "../../../core/i18n/I18n";

const SHOWN = 5;
/** Имена правил строками списка; длинный список — с числом остальных. */
export function nameItems(rules: readonly Rule[], t: ReturnType<typeof useT>) {
  return (
    <>
      {rules.slice(0, SHOWN).map((r) => (
        <li key={r.id}>{`«${r.name}»`}</li>
      ))}
      {rules.length > SHOWN && <li>{t("rules.andMore", { n: rules.length - SHOWN })}</li>}
    </>
  );
}
