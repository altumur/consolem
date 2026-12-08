import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { CHAPTERS, topicOf } from "../src/sections/learn/chapters.ts";

// learn-catalog.json: каталог учебных глав для UI и бэкенда VMS (запрос w2c, ADR-VMS-0004, п. 1).
// Формат — как у tools/learn_catalog.mjs старой консоли.

const FORMAT = "consolem-learn-catalog/1";
interface Entry {
  id: string;
  title: string;
  goal: string;
  /** Язык показа и учебный набор встроенного сервера */
  lang: "ru";
  fixture: "demo";
}
export interface LearnCatalog {
  format: string;
  version: string | null;
  available: boolean;
  reason?: string;
  topics: (Entry & { chapters: Entry[] })[];
}

export function learnCatalog(available: boolean): LearnCatalog {
  if (!available) {
    const reason = "сборка без раздела «Обучение» (CONSOLEM_WITHOUT_LEARN)";
    return { format: FORMAT, version: null, available, reason, topics: [] };
  }
  const file = path.resolve(import.meta.dirname, "../lang/ru.json");
  const words = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>;
  const word = (key: string) => {
    const text = words[key];
    if (text === undefined) throw new Error(`Нет строки ${key} (lang/ru.json)`);
    return text;
  };
  const entry = (id: string): Entry => ({
    id,
    title: word(`learn.t.${id}`),
    goal: word(`learn.t.${id}.why`),
    lang: "ru",
    fixture: "demo",
  });
  const topics = [...new Set(CHAPTERS.map(topicOf))].map((id) => ({
    ...entry(id),
    chapters: CHAPTERS.filter((c) => topicOf(c) === id).map(entry),
  }));
  // Отпечаток: SHA-256 строки JSON.stringify({format, topics})
  const hash = createHash("sha256")
    .update(JSON.stringify({ format: FORMAT, topics }))
    .digest("hex");
  return { format: FORMAT, version: `sha256:${hash}`, available, topics };
}
