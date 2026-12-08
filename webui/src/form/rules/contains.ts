import { isRecord } from "../../core/draft/draft";

/** Фраза значения {contains: "фраза"}: поле события содержит её слова; null — значение другое. */
export function containsOf(v: unknown): string | null {
  if (!isRecord(v) || Object.keys(v).length !== 1) return null;
  return typeof v["contains"] === "string" ? v["contains"] : null;
}
/** Слова фразы: каждое в {…}; скобок нет — вся фраза. */
export function containsWords(phrase: string): string[] {
  const braces = [...phrase.matchAll(/\{(.*?)\}/g)].map((m) => m[1] ?? "");
  return (braces.length ? braces : [phrase]).map((w) => w.trim()).filter(Boolean);
}
