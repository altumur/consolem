import { useT } from "../core/i18n/I18n";
import { openPlan, planSize, useAdd } from "../form/add/store";

/** «В плане: N» в шапке: закрытый мастер план не теряет. */
export function PlanCount() {
  const t = useT();
  const n = useAdd(planSize);
  if (!n) return null;
  return (
    <button type="button" className="hd-plan" onClick={openPlan}>
      {t("add.inPlan", { n })}
    </button>
  );
}
