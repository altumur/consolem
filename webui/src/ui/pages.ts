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

/** Все слова запроса есть в тексте. */
export function matches(q: string, ...parts: readonly unknown[]): boolean {
  const text = parts.filter(Boolean).join("\n").toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
