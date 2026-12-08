import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { pageMeta } from "../core/api/connection";
import { learning } from "../core/learn/mode";
import type { Service } from "../core/api/assistTurn";
import type { Chat } from "./chat";

// Демо-страница статическая: её сервер живёт в браузере и отвечает заглушкой, а модель — за отдельной службой.
// Служба открыта всем; ответила 401 — её закрыли, тогда нужен код. Паролей служба не получает.

/** Адрес службы: ?assist=…, метка страницы, а на публичной странице — её метка. Со своим бэкендом службы нет. */
export function serviceUrl(search: string, host: string, meta: (name: string) => string | null): string {
  const params = new URLSearchParams(search);
  const raw =
    params.get("assist") ??
    meta("consolem-assist") ??
    (host === "altumur.github.io" ? meta("consolem-assist-public") : null);
  if (!raw || params.get("api") || meta("consolem-api")) return "";
  const url = URL.canParse(raw) ? new URL(raw) : null;
  return url && /^https?:$/.test(url.protocol) ? url.href.replace(/\/+$/, "") : "";
}

const KEY = "consolem-assist-code";
interface Code {
  url: string;
  code: string;
}
function savedCode(): Code | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Code | null;
  } catch {
    return null;
  }
}
/** Код доступа: до конца вкладки и только для своего адреса. */
const access = createStore<{ saved: Code | null; wanted: boolean }>(() => ({ saved: savedCode(), wanted: false }));

export function setCode(code: string | null) {
  const saved = code === null ? null : { url: address(), code };
  access.setState({ saved });
  try {
    if (saved) sessionStorage.setItem(KEY, JSON.stringify(saved));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Хранилище браузера закрыто: код живёт до перезагрузки
  }
}
/** Служба просит код. */
export function wantCode() {
  setCode(null);
  access.setState({ wanted: true });
}

// Показ «Обучения» идёт на заглушке
const address = () => (learning ? "" : serviceUrl(location.search, location.hostname, pageMeta));
export function service(): Service {
  const url = address();
  const { saved } = access.getState();
  return { url, code: saved?.url === url ? saved.code : "" };
}

/** Кто отвечает: off — бэкенд, службы нет; fixture — у набора нет службы; nocode — ждёт код; stub — выбрали заглушку. */
export type Mode = "off" | "fixture" | "nocode" | "stub" | "on";
export function modeOf(chat: Pick<Chat, "stub">): Mode {
  const { url, code } = service();
  if (!url) return "off";
  const fixture = new URLSearchParams(location.search).get("fixture") ?? "demo";
  if (fixture !== "demo" && window.CONSOLEM_FIXTURES?.[fixture]) return "fixture";
  if (access.getState().wanted && !code) return "nocode";
  return chat.stub ? "stub" : "on";
}
export function useMode(chat: Pick<Chat, "stub">): Mode {
  useStore(access, (s) => s);
  return modeOf(chat);
}
