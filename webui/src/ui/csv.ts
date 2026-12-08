import { saveFile } from "./saveFile";

// Значение, похожее на формулу, таблица выполнила бы: апостроф это снимает
const cell = (value: string | number, separator: string) => {
  const text = typeof value === "number" ? String(value) : value.replace(/^(?=[=+\-@\t\r])/, "'");
  return text.includes(separator) || /["\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
export const unquoteFormula = (text: string) => text.replace(/^'(?=[=+\-@\t\r])/, "");

export type CsvRows = readonly (readonly (string | number)[])[];
export const csv = (rows: CsvRows, separator = ",") =>
  rows.map((r) => r.map((v) => cell(v, separator)).join(separator)).join("\r\n");

/** Отдать таблицу файлом. С BOM: иначе Excel не узнает UTF-8. */
export const saveCsv = (name: string, text: string) =>
  saveFile(name, `\ufeff${text.replace(/^\ufeff/, "")}`, "text/csv;charset=utf-8");
