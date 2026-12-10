import { isRecord } from "../../core/draft/draft";

/**
 * Слова значения {contains}: текст события содержит каждое; null — значение другое.
 * С 0.75.0 contains — список слов, скобки внутри слова — обычные символы. Не список
 * (и строка 0.73.0) — значение {contains} без слов: сервер такое правило не примет.
 */
export function containsOf(v: unknown): string[] | null {
  if (!isRecord(v) || Object.keys(v).length !== 1 || !("contains" in v)) return null;
  const said = v["contains"];
  if (!Array.isArray(said)) return [];
  return said
    .filter((w): w is string => typeof w === "string")
    .map((w) => w.trim())
    .filter(Boolean);
}
