import type { Messages } from "./languages";

const HEBREW = "אבגדהוזחטיכלמנסעפצקרשת";

/** Учебный язык: латинские буквы → еврейские, подстановки {…} и метки <…> не тронуты. Один ключ пропущен нарочно. */
export function pseudoRtl(english: Messages): Messages {
  return Object.fromEntries(
    Object.entries(english)
      .filter(([key]) => key !== "rail.sections")
      .map(([key, text]) => [key, translate(text)]),
  );
}

function translate(text: string): string {
  let depth = 0;
  return Array.from(text, (ch) => {
    if (ch === "{" || ch === "<") depth++;
    if (ch === "}" || ch === ">") depth--;
    return depth === 0 && /[a-z]/i.test(ch) ? (HEBREW[ch.toLowerCase().charCodeAt(0) % HEBREW.length] ?? ch) : ch;
  }).join("");
}
