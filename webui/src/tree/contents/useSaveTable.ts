import { useT } from "../../core/i18n/I18n";
import { csv, saveCsv } from "../../ui/csv";
import { toast } from "../../ui/toasts";

/** Таблица владельца файлом CSV. */
export function useSaveTable(owner: string) {
  const t = useT();
  return (head: readonly string[], rows: readonly (readonly string[])[]) => {
    if (!rows.length) {
      toast(t("contents.csvEmpty"));
      return;
    }
    const name = `${owner.replace(/[^\p{L}\p{N}_.-]+/gu, "_").slice(0, 48)}_devices.csv`;
    saveCsv(name, csv([head, ...rows]));
    toast(t("contents.csvSaved", { name, n: rows.length }));
  };
}
