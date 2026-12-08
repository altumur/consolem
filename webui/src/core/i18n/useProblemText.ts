import { useCallback } from "react";
import { useIntl } from "react-intl";
import { problemKeys } from "../api/problem";

/** Отказ сервера словами интерфейса. */
export function useProblemText() {
  const intl = useIntl();
  return useCallback(
    (error: unknown) => {
      const { keys, code } = problemKeys(error);
      const id = keys.find((key) => key in intl.messages) ?? "problem.noAnswer";
      return intl.formatMessage({ id }, { code });
    },
    [intl],
  );
}
