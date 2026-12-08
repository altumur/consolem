import { isRecord } from "../../core/draft/draft";

/**
 * Слова значения {contains}: текст события содержит каждое; null — значение другое.
 * Список слов или, как в 0.73.0, фраза: каждое слово в {…}, а без скобок — вся фраза.
 */
export function containsOf(v: unknown): string[] | null {
  if (!isRecord(v) || Object.keys(v).length !== 1) return null;
  const said = v["contains"];
  if (typeof said !== "string" && !Array.isArray(said)) return null;
  const words = typeof said === "string" ? inBraces(said) : said.map(String);
  return words.map((w) => w.trim()).filter(Boolean);
}
function inBraces(phrase: string): string[] {
  const braces = [...phrase.matchAll(/\{(.*?)\}/g)].map((m) => m[1] ?? "");
  return braces.length ? braces : [phrase];
}
