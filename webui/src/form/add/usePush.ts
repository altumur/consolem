import { useT } from "../../core/i18n/I18n";
import { toast } from "../../ui/toasts";
import { addRows, planSize, useAdd, type PlanRow } from "./store";

/** Сказать, сколько взяли в план. */
export function useToastPlan() {
  const t = useT();
  return (n: number, twice: number, total: number) =>
    toast(t(twice ? "add.pushedSome" : "add.pushed", { n, twice, total }));
}
/** Положить в план и сказать, сколько взяли. */
export function usePush() {
  const tell = useToastPlan();
  const folderId = useAdd((s) => s.folder);
  const before = useAdd(planSize);
  return (rows: readonly Omit<PlanRow, "id">[]): number => {
    const n = addRows(rows.map((row) => ({ ...row, folderId })));
    tell(n, rows.length - n, before + n);
    return n;
  };
}
