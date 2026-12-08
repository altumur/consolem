import { useT } from "../../core/i18n/I18n";
import { toast } from "../../ui/toasts";
import { addRows, planSize, useAdd, type PlanRow } from "./store";

/** Положить в план и сказать, сколько взяли. */
export function usePush() {
  const t = useT();
  const folderId = useAdd((s) => s.folder);
  const before = useAdd(planSize);
  return (rows: readonly Omit<PlanRow, "id">[]): number => {
    const n = addRows(rows.map((row) => ({ ...row, folderId })));
    const twice = rows.length - n;
    const total = before + n;
    toast(twice ? t("add.pushedSome", { n, twice, total }) : t("add.pushed", { n, total }));
    return n;
  };
}
