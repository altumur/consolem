import { useT } from "../core/i18n/I18n";
import type { PlanValueProps } from "../core/kinds/card";
import { useAllFolders } from "./useAllFolders";

const asUids = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);

/** Папки в плане: было — сколько, станет — откуда убрать и куда добавить. */
export function FoldersValue({ value, was }: PlanValueProps) {
  const t = useT();
  const { all } = useAllFolders();
  const now = asUids(value);
  if (!was) return t("plan.folders.count", { n: now.length });
  const before = asUids(was.value);
  const name = (uid: string) => all?.find((f) => f.uid === uid)?.name ?? uid;
  return [
    ...before.filter((f) => !now.includes(f)).map((f) => t("plan.folders.out", { name: name(f) })),
    ...now.filter((f) => !before.includes(f)).map((f) => t("plan.folders.in", { name: name(f) })),
  ].join("; ");
}
