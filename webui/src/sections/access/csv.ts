import { groupsOf, catalogOf, roleOf, type AccessState, type User } from "./model";

export const COLUMNS = [
  "login",
  "name",
  "email",
  "enabled",
  "roles",
  "role_until",
  "groups",
  "account_until",
  "web_limit",
  "mobile_limit",
  "source",
  "last_login",
] as const;

// Значение, похожее на формулу, таблица выполнила бы: апостроф это снимает
const cell = (value: string | number) => {
  const text = String(value).replace(/^(?=[=+\-@])/, "'");
  return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
export const unquoteFormula = (text: string) => text.replace(/^'(?=[=+\-@])/, "");

export function usersCsv(state: AccessState, users: readonly User[]): string {
  const name = (id: string) => roleOf(state, id)?.name ?? id;
  const rows = users.map((u) => [
    u.login,
    u.name,
    u.email,
    u.enabled ? 1 : 0,
    u.roleIds.map(name).join("|"),
    u.roleIds.flatMap((id) => (u.roleUntil[id] ? `${name(id)}=${u.roleUntil[id]}` : [])).join("|"),
    groupsOf(state, u.id)
      .map((g) => g.name)
      .join("|"),
    u.expiresDate ?? "",
    u.webSessions,
    u.mobileSessions,
    u.catalogId ? (catalogOf(state, u.catalogId)?.name ?? u.catalogId) : "local",
    u.lastLoginDate ?? "",
  ]);
  return [COLUMNS.join(";"), ...rows.map((r) => r.map(cell).join(";"))].join("\r\n");
}
export function fileName(prefix: string, name: string): string {
  const safe = name
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${[prefix, safe].filter(Boolean).join("-")}.csv`;
}
export function saveCsv(text: string, file: string) {
  const url = URL.createObjectURL(new Blob(["﻿", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

const SEPARATORS = [";", ",", "\t"] as const;
export type Separator = (typeof SEPARATORS)[number];
/** Разделитель: при нём в первых строках поровну столбцов. Запятая внутри названия не сбивает. */
export function separatorOf(text: string): Separator {
  const lines = text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .slice(0, 10);
  const count = (line: string, sep: string) => line.replace(/"[^"]*"/g, "").split(sep).length - 1;
  const first = lines[0] ?? "";
  const even = SEPARATORS.find((s) => count(first, s) > 0 && lines.every((l) => count(l, s) === count(first, s)));
  return even ?? SEPARATORS.reduce((best, s) => (count(first, s) > count(first, best) ? s : best));
}

export interface CsvRow {
  /** Номер строки файла: пустые строки и ячейки в несколько строк сдвигают счёт */
  line: number;
  cells: string[];
}
/** Строки таблицы; openQuote — строка с кавычкой, которую не закрыли. */
export function parseCsv(text: string, sep: string): { rows: CsvRow[]; openQuote?: number } {
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let value = "";
  let quoted = false;
  let line = 1;
  let started = 1;
  let quoteAt = 0;
  const end = () => {
    cells.push(value.trim());
    if (cells.some(Boolean)) rows.push({ line: started, cells });
    cells = [];
    value = "";
    started = line + 1;
  };
  const source = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < source.length; i++) {
    const c = source.charAt(i);
    if (quoted) {
      if (c !== '"') value += c;
      else if (source[i + 1] === '"') {
        value += c;
        i++;
      } else quoted = false;
    } else if (c === '"' && !value) {
      quoted = true;
      quoteAt = line;
    } else if (c === sep) {
      cells.push(value.trim());
      value = "";
    } else if (c === "\n") end();
    else value += c;
    if (c === "\n") line++;
  }
  if (value || cells.length) end();
  return quoted ? { rows, openQuote: quoteAt } : { rows };
}

/** Файл: BOM UTF-16, иначе строгий UTF-8, а если не вышло — windows-1251. */
export function decode(bytes: Uint8Array): { encoding: string; text: string } {
  const as = (encoding: string, fatal = false) => ({
    encoding,
    text: new TextDecoder(encoding, { fatal }).decode(bytes),
  });
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return as("utf-16le");
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return as("utf-16be");
  try {
    return as("utf-8", true);
  } catch {
    return as("windows-1251");
  }
}
/** «ГГГГ-ММ-ДД» или «ДД.ММ.ГГГГ»; null — не дата. */
export function parseDate(text: string): string | null {
  const iso = text.replace(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, "$3-$2-$1");
  const found = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(iso);
  if (!found) return null;
  const [y = 0, m = 0, d = 0] = found.slice(1).map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
}
