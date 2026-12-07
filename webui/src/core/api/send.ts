import { connection } from "./connection";

export class ApiError extends Error {
  readonly status: number;
  readonly problem: unknown;
  constructor(status: number, problem: unknown) {
    super(`API: ${status}`);
    this.status = status;
    this.problem = problem;
  }
}

/** Запрос сгенерированного клиента (gen/contract.ts). Вход, If-Match и повторы — шаг 2.1 плана. */
export async function send<T>(url: string, init: RequestInit): Promise<T> {
  const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : (init.body ?? undefined);
  const headers = Object.fromEntries(new Headers(init.headers));
  const res = await connection().raw(init.method ?? "GET", url, body, headers);
  if (res.status >= 400) throw new ApiError(res.status, res.body);
  return res.body as T;
}
