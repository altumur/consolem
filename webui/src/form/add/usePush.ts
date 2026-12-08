import { useT } from "../../core/i18n/I18n";
import { toast } from "../../ui/toasts";
import { addRows, type PlanRow } from "./store";

/** Положить в план и сказать, сколько взяли. */
export function usePush() {
  const t = useT();
  return (rows: readonly Omit<PlanRow, "id">[]): number => {
    const n = addRows(rows);
    const twice = rows.length - n;
    toast(twice ? t("add.pushedSome", { n, twice }) : t("add.pushed", { n }));
    return n;
  };
}
