import type { StreamMessage } from "./gen/contract.schemas";
import { ApiError } from "./problem";

/** Открытый поток клиента api/client.js: вызов закрывает его, reopen — новый поток со списком наблюдаемых в адресе. */
export interface Subscription {
  (): void;
  reopen(ids: string[]): void;
}
export type Subscribe = (onMessage: (m: StreamMessage) => void, onReconnect: () => void) => Subscription;

interface Options {
  subscribe: Subscribe;
  /** PUT /stream/{clientId}/watch; null — система его не объявила */
  putWatch: ((clientId: string, ids: string[]) => Promise<unknown>) | null;
  watchMax: number;
  onMessage: (m: StreamMessage) => void;
  /** События могли пропасть: перечитать открытое */
  onMissed: () => void;
}

/** Поток событий и список наблюдаемых объектов: события объектов приходят только по нему и детям объектов из него. */
export function openStream({ subscribe, putWatch, watchMax, onMessage, onMissed }: Options) {
  let client: string | null = null;
  let wanted: string[] = [];
  // Что уже знает сервер
  let known = "";
  let missed = false;
  let closed = false;

  const stream = subscribe((m) => {
    if (closed) return;
    if (m.type === "stream.hello") {
      client = m.clientId ?? null;
      if (missed) {
        missed = false;
        onMissed();
      }
      syncWatch();
      return;
    }
    onMessage(m);
  }, onMissed);

  function syncWatch() {
    const mine = client;
    const key = wanted.join();
    if (!mine || !putWatch || key === known || closed) return;
    known = key;
    putWatch(mine, wanted).catch((e: unknown) => {
      if (known === key) known = "";
      if (!(e instanceof ApiError) || e.status !== 404 || mine !== client || closed) return;
      // PUT пришёл другому экземпляру консоли: новый поток держит список сам
      client = null;
      known = wanted.join();
      missed = true;
      stream.reopen(wanted);
    });
  }

  return {
    /** Что на экране, важное — первым: сверх предела сервера не уходит. */
    watch(ids: string[]) {
      wanted = [...new Set(ids)].slice(0, watchMax);
      syncWatch();
    },
    close() {
      closed = true;
      stream();
    },
  };
}
