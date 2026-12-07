import { useCallback } from "react";
import { useIntl } from "react-intl";
import type { Text } from "../api/gen/contract.schemas";

/** Подпись сервера: сначала ключ в словаре интерфейса, нет ключа — текст сервера как есть. */
export function useText() {
  const intl = useIntl();
  return useCallback(
    (text: Text | undefined) =>
      text?.key && text.key in intl.messages ? intl.formatMessage({ id: text.key }) : (text?.text ?? ""),
    [intl],
  );
}
