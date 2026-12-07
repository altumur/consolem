import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { apiStatus } from "../api/status";
import { findLanguage } from "./languages";

const KEY = "consolem.lang";
function saved(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
/** Язык: ?lang= страницы, затем выбор прошлого раза, затем русский. */
const language = createStore<{ code: string }>(() => {
  const { code } = findLanguage(new URLSearchParams(location.search).get("lang") ?? saved());
  apiStatus.setState({ lang: code });
  return { code };
});
export const useLanguage = () => useStore(language, (s) => s.code);

export function setLanguage(code: string) {
  language.setState({ code });
  apiStatus.setState({ lang: code });
  try {
    localStorage.setItem(KEY, code);
  } catch {
    // Выбор живёт до перезагрузки
  }
}
