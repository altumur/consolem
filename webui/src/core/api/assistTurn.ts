import { connection } from "./connection";
import type { AssistEvent, AssistTurnRequest, Problem } from "./gen/contract.schemas";
import { ApiError } from "./problem";

// Сгенерированный клиент ждёт поток как Response, а связь у нас через api/client.js
const ENDS = new Set<AssistEvent["type"]>(["question", "plan", "refused", "answer", "found", "error"]);
const ends = ({ type }: AssistEvent) => ENDS.has(type);

/** Отказ службы демо-страницы: сколько секунд она просит ждать. */
export class ServiceError extends ApiError {
  readonly retryAfter: number;
  constructor(status: number, problem: Problem | null, retryAfter: number) {
    super(status, problem);
    this.retryAfter = retryAfter;
  }
}
export interface Service {
  url: string;
  code: string;
}

/** Ход разговора с ассистентом: сообщения по одному. service — служба демо-страницы вместо бэкенда. */
export async function assistTurn(
  body: AssistTurnRequest,
  onEvent: (m: AssistEvent) => void,
  signal: AbortSignal,
  service: Service | null,
): Promise<void> {
  const opts = { ends, signal };
  try {
    if (service) await window.ConsolemApi?.assistTurn(service.url, service.code, body, onEvent, opts);
    else await connection().stream("/assist/turns", body, onEvent, opts);
  } catch (e) {
    if (signal.aborted) return;
    const { status = 0, problem = null, retryAfter = 0 } = e as Partial<ServiceError>;
    throw service ? new ServiceError(status, problem, retryAfter) : new ApiError(status, problem);
  }
}
