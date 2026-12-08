import { useCallback } from "react";
import { useIntl } from "react-intl";
import type { Text } from "../api/gen/contract.schemas";

/** Подпись сервера: сначала ключ в словаре интерфейса, нет ключа — текст сервера как есть. */
export function useText() {
  const intl = useIntl();
  return useCallback(
    (text: Text | undefined) => {
      const own = text?.key ? intl.messages[text.key] : undefined;
      return typeof own === "string" ? own : (text?.text ?? "");
    },
    [intl],
  );
}
