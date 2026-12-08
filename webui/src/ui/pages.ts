import keyboard from "./keyboard.json";

export const PAGE_SIZES = [10, 25, 50, 100, 200] as const;

/** Номера вокруг текущей страницы и края; null — пропуск. */
export function pageNumbers(at: number, last: number): (number | null)[] {
  const near = Array.from({ length: last }, (_, i) => i + 1).filter(
    (p) =>
      last <= 7 ||
      p === 1 ||
      p === last ||
      Math.abs(p - at) <= 1 ||
      (at <= 4 && p <= 5) ||
      (at >= last - 3 && p >= last - 4),
  );
  return near.flatMap((p, i) => (i && p - (near[i - 1] ?? 0) > 1 ? [null, p] : [p]));
}

const { en, ru, yo, ye } = keyboard;
const plain = (text: string) => text.toLowerCase().replaceAll(yo, ye);

/** Текст запроса для RegExp: «е» находит и «ё». */
export const asPattern = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll(ye, `[${ye}${yo}]`);

/** Слова запроса: как набрали и как это читается в русской раскладке. */
export function queryWords(q: string): string[][] {
  const typed = plain(q).trim();
  const other = plain(Array.from(typed, (ch) => ru[en.indexOf(ch)] ?? ch).join(""));
  return [...new Set([typed, other])].filter(Boolean).map((v) => v.split(/\s+/));
}

/** Все слова запроса есть в тексте. */
export function matches(q: string, ...parts: readonly unknown[]): boolean {
  const text = plain(parts.filter(Boolean).join("\n"));
  return !q.trim() || queryWords(q).some((words) => words.every((word) => text.includes(word)));
}
