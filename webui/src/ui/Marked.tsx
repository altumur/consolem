import { asPattern, queryWords } from "./pages";

/** Текст с подсвеченными словами запроса. */
export function Marked({ text, q }: { text: string; q: string }) {
  const words = queryWords(q).flat();
  if (!words.length) return text;
  // Нечётные куски — совпадения
  const parts = text.split(new RegExp(`(${words.map(asPattern).join("|")})`, "gi"));
  return parts.map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}
