import { createStore } from "zustand/vanilla";
import type { SourceUnavailable } from "./gen/contract.schemas";

interface ApiStatus {
  /** 401: сессии нет */
  loggedOut: boolean;
  /** Бэкенд запускается, следующая попытка через столько секунд */
  startingSec: number | null;
  /** Источники, которые не ответили последнему чтению объектов или дерева */
  unavailable: SourceUnavailable[] | null;
  /** Язык подписей сервера (Accept-Language) */
  lang: string;
}

/** Состояние связи с сервером: пишет клиент, показывает оболочка. */
export const apiStatus = createStore<ApiStatus>(() => ({
  loggedOut: false,
  startingSec: null,
  unavailable: null,
  lang: "ru",
}));
