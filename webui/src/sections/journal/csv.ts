import { getExportJournalUrl } from "../../core/api/gen/contract";
import type { ExportJournalParams, ListJournalParams } from "../../core/api/gen/contract.schemas";
import { request } from "../../core/api/send";

export interface CsvFile {
  name: string;
  text: string;
  rows: number;
}
/** Все события отбора: файл собирает сервер. */
export async function readCsv(p: ListJournalParams, tz: string, locale: string): Promise<CsvFile> {
  const ru = locale.startsWith("ru");
  // Excel делит столбцы так, как принято в его языке
  const query = { ...p, tz, lang: ru ? "ru" : "en", delimiter: ru ? ";" : "," } as ExportJournalParams;
  const res = await request("GET", getExportJournalUrl(query));
  const text = typeof res.body === "string" ? res.body : "";
  return {
    text,
    name: /filename="([^"]+)"/.exec(res.headers["content-disposition"] ?? "")?.[1] ?? "journal.csv",
    rows: Math.max(0, text.split("\r\n").length - 2),
  };
}
