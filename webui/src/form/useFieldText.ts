import { useMemo } from "react";
import { useWord } from "../core/i18n/useWord";
import { useText } from "../core/i18n/useText";
import type { FieldSchema } from "./schema";

/** Подписи поля и его значений: слова сервера, нет их — слова консоли, нет и их — имя из схемы. */
export function useFieldText() {
  const word = useWord();
  const text = useText();
  return useMemo(() => {
    return {
      label: (name: string, schema: FieldSchema | undefined): string =>
        text(schema?.["x-label"]) || schema?.title || word(`prop.${name}`, name),
      value: (schema: FieldSchema, value: string | number): string =>
        text(schema["x-enum-labels"]?.[String(value)]) || word(`value.${value}`, String(value)),
    };
  }, [word, text]);
}
