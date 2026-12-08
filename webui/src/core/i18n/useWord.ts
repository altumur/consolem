import { useCallback } from "react";
import { useIntl, type PrimitiveType } from "react-intl";

/** Слово словаря по коду сервера; кода в словаре нет — запасное. */
export function useWord() {
  const intl = useIntl();
  return useCallback(
    (key: string, fallback: string, values?: Record<string, PrimitiveType>) =>
      key in intl.messages ? intl.formatMessage({ id: key }, values) : fallback,
    [intl],
  );
}
