import type ru from "../../../lang/ru.json";

export type MessageKey = keyof typeof ru;
export type Messages = Partial<Record<MessageKey, string>>;

export interface Language {
  code: string;
  /** Как язык называет себя сам */
  name: string;
  dir: "ltr" | "rtl";
  load: () => Promise<Messages>;
}

/** Новый язык — файл в lang/ и строка здесь. Русский и английский полные, остальные могут быть неполными. */
export const LANGUAGES: Language[] = [
  { code: "ru", name: "Русский", dir: "ltr", load: async () => (await import("../../../lang/ru.json")).default },
  { code: "en", name: "English", dir: "ltr", load: loadEnglish },
];
// Учебный язык справа налево — только в сборке для проверок (vite --mode e2e)
if (__TEST_LANGUAGES__) {
  LANGUAGES.push({
    code: "ar-XB",
    name: "Учебный",
    dir: "rtl",
    load: async () => (await import("./pseudo")).pseudoRtl(await loadEnglish()),
  });
}

async function loadEnglish(): Promise<Messages> {
  return (await import("../../../lang/en.json")).default;
}

export function findLanguage(code: string | null, list = LANGUAGES): Language {
  const found = list.find((l) => l.code === code) ?? list[0];
  if (!found) throw new Error("Список языков пуст");
  return found;
}

/** Строки языка; чего в нём нет — по-английски. */
export async function loadMessages(language: Language): Promise<Messages> {
  if (language.code === "ru" || language.code === "en") return language.load();
  const [english, own] = await Promise.all([loadEnglish(), language.load()]);
  return { ...english, ...own };
}
