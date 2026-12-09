import { createStore } from "zustand/vanilla";
import { learning } from "../learn/mode";

// Настройка места — config.json рядом с index.html (webui/INSTALL.md). Его кладёт установка: в архиве консоли и в
// MANIFEST.json его нет, у каждого места свой. Нет файла — умолчания: API — api/ от страницы, вход — ../, учебных
// данных нет. Файл читается до запуска приложения (main.tsx); ошибка чтения или неверный JSON — ошибка на экране.

export interface Place {
  /** Адрес API: от страницы или полный */
  api: string;
  /** Страница входа; null — входа нет (стенд): по 401 — уведомление, а не переход */
  login: string | null;
  /** Учебные данные встроенного сервера вместо API */
  demo: boolean;
  /** Служба ассистента учебной страницы (src/assistant/service.ts) */
  assist: string | null;
}
/** Почему консоль не запущена. detail — текст сбоя браузера или имя поля. */
export interface PlaceProblem {
  /** server — demo: true, а встроенный сервер не загрузился */
  why: "read" | "json" | "field" | "unknown" | "server";
  detail: string;
}

export const DEFAULT_PLACE: Place = { api: "api", login: "../", demo: false, assist: null };
export const PLACE_FILE = "config.json";

const isProblem = (v: Place | PlaceProblem): v is PlaceProblem => "why" in v;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Текст config.json → настройка. Незнакомое поле — тоже ошибка: опечатка не должна молча дать умолчание. */
export function parsePlace(text: string): Place | PlaceProblem {
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch (e) {
    return { why: "json", detail: message(e) };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return { why: "json", detail: "" };
  const out = { ...DEFAULT_PLACE };
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const wrong = { why: "field", detail: key } as const;
    if (key === "demo") {
      if (typeof value !== "boolean") return wrong;
      out.demo = value;
    } else if (key === "api" || key === "assist") {
      if (typeof value !== "string" || !value) return wrong;
      out[key] = value;
    } else if (key === "login") {
      if (value !== null && (typeof value !== "string" || !value)) return wrong;
      out.login = value;
    } else return { why: "unknown", detail: key };
  }
  return out;
}

const store = createStore<Place>(() => DEFAULT_PLACE);
/** Настройка этой страницы. До loadPlace — умолчания (тесты vitest). */
export const place = (): Place => store.getState();

/** Прочитать config.json. 404 — файла нет: умолчания. */
export async function loadPlace(read: typeof fetch = fetch): Promise<PlaceProblem | null> {
  let res: Response;
  try {
    res = await read(PLACE_FILE, { cache: "no-store", credentials: "same-origin" });
  } catch (e) {
    return { why: "read", detail: message(e) };
  }
  if (res.status === 404) {
    store.setState(DEFAULT_PLACE, true);
    return null;
  }
  if (!res.ok) return { why: "read", detail: `HTTP ${String(res.status)}` };
  const parsed = parsePlace(await res.text());
  if (isProblem(parsed)) return parsed;
  store.setState(parsed, true);
  return null;
}

/** Адрес API из ?api= страницы — для разработки, главнее config.json. */
export const searchApi = (search = location.search) => new URLSearchParams(search).get("api") || null;

/** Встроенный сервер вместо API: учебный режим «Обучения» или demo: true без ?api=. */
export function embedded(p = place(), search = "location" in globalThis ? location.search : ""): boolean {
  return learning || (p.demo && !searchApi(search));
}
