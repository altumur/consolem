import { apiStatus } from "../api/status";

/** Порядок строк в списках и таблицах — по языку интерфейса (его же сервер получает в Accept-Language): на русском как старая консоль («ru»). numeric — «Камера 2» раньше «Камера 10». */
export function compareText(a: string, b: string, numeric = false): number {
  return a.localeCompare(b, apiStatus.getState().lang, numeric ? { numeric: true } : undefined);
}
