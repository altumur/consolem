import type { Problem } from "../../core/api/gen/contract.schemas";
import { ApiError } from "../../core/api/problem";
import type { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import type { Json } from "../messages";

export type RefusalCode =
  | "NOT_SUPPORTED"
  | "VALIDATION_FAILED"
  | "PERMISSION_DENIED"
  | "BUSY"
  | "CANCELLED"
  | "NOT_FOUND"
  | "UPSTREAM_UNAVAILABLE";
interface Details {
  field?: string;
  params?: Json;
  /** Текст точнее общего текста кода */
  text?: MessageKey;
}
/** Отказ самого моста: запрос на сервер не ушёл. */
export class Refusal extends Error {
  readonly code: RefusalCode;
  readonly details: Details;
  constructor(code: RefusalCode, details: Details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}
export const invalid = (field: string) => new Refusal("VALIDATION_FAILED", { field });

/** Ответ на вопрос страницы, сообщение result без id. */
export type Answer = { ok: true; status: number; body?: unknown; etag?: string } | Failure;
interface Failure {
  ok: false;
  status: number;
  problem: Json;
}

/** Исключение → ответ странице: отказ моста — status 0, отказ сервера — как есть. */
export function failure(e: unknown, t: ReturnType<typeof useT>): Failure {
  if (e instanceof ApiError && e.status > 0) return { ok: false, status: e.status, problem: problemOf(e) };
  const refusal = e instanceof Refusal ? e : new Refusal("UPSTREAM_UNAVAILABLE");
  if (!(e instanceof Refusal || e instanceof ApiError)) console.warn("setup/1", e);
  const { text = `page.no.${refusal.code}`, field, params } = refusal.details;
  const problem = { code: refusal.code, message: t(text), ...(field && { field }), ...(params && { params }) };
  return { ok: false, status: 0, problem };
}

// Только поля Problem протокола: страница не получает лишнего из ответа сервера
function problemOf({ status, problem }: ApiError): Json {
  if (!problem) return { code: status === 404 ? "NOT_FOUND" : "INTERNAL", message: "" };
  const { code, message, field, params, current, errors } = problem as Problem & { current?: unknown };
  return {
    code,
    message,
    ...(field && { field }),
    ...(params && { params }),
    ...(!!current && { current }),
    ...(errors && {
      errors: errors.map((e) => ({
        code: e.code,
        ...(e.field && { field: e.field }),
        ...(e.params && { params: e.params }),
      })),
    }),
  };
}
