import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import type { MessageKey } from "../../core/i18n/languages";

type Part = ReactNode | ((chunks: ReactNode[]) => ReactNode);
/** Фраза, внутри которой есть выделение или ссылки: «Действует <b>{level}</b>». */
export function useRich() {
  const { formatMessage } = useIntl();
  return (id: MessageKey, values: Record<string, Part>): ReactNode =>
    formatMessage({ id }, { b: (chunks: ReactNode[]) => <b>{chunks}</b>, ...values });
}
