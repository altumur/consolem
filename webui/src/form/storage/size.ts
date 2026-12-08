import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";

export const GB = 1024 ** 3;
export const TB = 1024 ** 4;
/** Том больше сервер долго проверяет после сбоя */
const BIG = 30 * TB;

/** Байты словами: «4 ТБ», «128 ГБ». */
export function useSizeText() {
  const t = useT();
  const intl = useIntl();
  return (bytes: unknown) => {
    if (typeof bytes !== "number") return "—";
    const big = bytes >= TB;
    const n = intl.formatNumber(bytes / (big ? TB : GB), { maximumFractionDigits: 1 });
    return big ? t("stor.tb", { n }) : t("stor.gb", { n });
  };
}

export type SizeProblem = "none" | "small" | "noRoom" | "big";
/** Что не так с размером тома; "big" — только совет. */
export function sizeProblem(bytes: unknown, free: number | null): SizeProblem | null {
  if (typeof bytes !== "number" || !(bytes > 0)) return "none";
  if (bytes < GB) return "small";
  if (free !== null && bytes > free) return "noRoom";
  return bytes > BIG ? "big" : null;
}

/** Байты → число для поля: не больше двух знаков после запятой. */
export const inUnit = (bytes: number, unit: number) => Math.round((bytes / unit) * 100) / 100;
