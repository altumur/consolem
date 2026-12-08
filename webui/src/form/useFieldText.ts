import { useMemo } from "react";
import { useIntl } from "react-intl";
import { useText } from "../core/i18n/useText";
import type { FieldSchema } from "./schema";

/** Подписи поля и его значений: слова сервера, нет их — слова консоли, нет и их — имя из схемы. */
export function useFieldText() {
  const intl = useIntl();
  const text = useText();
  return useMemo(() => {
    const word = (key: string, otherwise: string) =>
      key in intl.messages ? intl.formatMessage({ id: key }) : otherwise;
    return {
      label: (name: string, schema: FieldSchema | undefined): string =>
        text(schema?.["x-label"]) || schema?.title || word(`prop.${name}`, name),
      value: (schema: FieldSchema, value: string | number): string =>
        text(schema["x-enum-labels"]?.[String(value)]) || word(`value.${value}`, String(value)),
    };
  }, [intl, text]);
}
