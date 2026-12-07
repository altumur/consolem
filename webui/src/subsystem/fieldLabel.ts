import type { JsonSchema, Text } from "../core/api/gen/contract.schemas";
import { isRecord } from "./messages";

/** Подпись поля по схеме вида; нет её — имя. */
export function fieldLabel(schema: JsonSchema | undefined, name: string): Text {
  const fields = schema?.["properties"];
  const field = isRecord(fields) ? fields[name] : null;
  const label = isRecord(field) ? field["x-label"] : null;
  return isRecord(label) ? (label as unknown as Text) : { text: name };
}
