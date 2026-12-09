import type { JsonSchema, Text } from "../../core/api/gen/contract.schemas";
import { asFields, type FieldSchema } from "../../form/schema";

const ENUMS: Readonly<Record<string, readonly string[]>> = {
  protocol: ["tcp", "udp", "rs232"],
  parity: ["none", "even", "odd"],
  encoding: ["auto", "utf8", "dos2win"],
  processing: ["line", "event", "json"],
  receiptSplit: ["skip", "none"],
  overlayFontStyle: ["bold", "italic", "underline", "strikeout"],
};
const own = (key: string, text: string): Text => ({ key, text, lang: "ru" });

/** Подписи полей кассы: в схеме их нет. */
export function fieldText(name: string): { label: Text; values: Record<string, Text> } {
  return {
    label: own(`pos.f.${name}`, name),
    values: Object.fromEntries((ENUMS[name] ?? []).map((v) => [v, own(`pos.v.${name}.${v}`, v)])),
  };
}

/** Слова плана: только то, чего нет в схеме вида. Подпись схемы главнее, как на экране */
export function planText(
  name: string,
  schema: JsonSchema | undefined,
): { label?: Text; values?: Record<string, Text> } {
  const p = asFields(schema).properties?.[name];
  const { label, values } = fieldText(name);
  return {
    ...(!p?.["x-label"] && { label }),
    ...(!p?.["x-enum-labels"] && Object.keys(values).length > 0 && { values }),
  };
}

export function withLabels(schema: FieldSchema): FieldSchema {
  const properties = Object.fromEntries(
    Object.entries(schema.properties ?? {}).map(([name, p]) => {
      const { label, values } = fieldText(name);
      return [name, { "x-label": label, "x-enum-labels": values, ...p }];
    }),
  );
  return { ...schema, properties };
}
