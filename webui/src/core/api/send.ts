import { connection } from "./connection";
import { createRequest } from "./request";
import { apiStatus } from "./status";

export const request = createRequest((...args) => connection().raw(...args), {
  lang: () => apiStatus.getState().lang,
  starting: (startingSec) => {
    apiStatus.setState({ startingSec });
  },
  partial: (unavailable) => {
    // Тот же список — не новость: плашку не перерисовываем
    if (JSON.stringify(unavailable) !== JSON.stringify(apiStatus.getState().unavailable))
      apiStatus.setState({ unavailable });
  },
  wait: (ms) => new Promise((ok) => setTimeout(ok, ms)),
});

/** Запрос сгенерированного клиента (gen/contract.ts). Отказ — исключение ApiError. */
export async function send<T>(url: string, init: RequestInit): Promise<T> {
  const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : (init.body ?? undefined);
  const headers = Object.fromEntries(new Headers(init.headers));
  const res = await request(init.method ?? "GET", url, body, headers);
  return res.body as T;
}
