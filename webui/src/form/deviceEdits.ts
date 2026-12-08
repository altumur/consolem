import type { Draft, Edit } from "../core/draft/draft";
import type { System } from "../core/kinds/system";
import { asFields, type FieldSchema } from "./schema";

export const SEND_PATH = ["properties", "streamsMode"];
/** Режим «Отправлять настройки устройству» есть, только если система объявила его у вида. */
export const hasSendMode = (kinds: System["kinds"], kind: string) =>
  "streamsMode" in (asFields(kinds.get(kind)?.schema).properties ?? {});
// У потока эти параметры тоже хранит устройство, хотя схема их не помечает
const STREAM_DEVICE = ["res", "fps"];

/** Правки параметров устройства в черновике. */
export const deviceEdits = (schema: FieldSchema, draft: Draft | undefined): readonly Edit[] =>
  (draft?.edits ?? []).filter(({ path: [, name = ""] }) => schema.properties?.[name]?.["x-dev"]);

export const streamDeviceEdits = (schema: FieldSchema, draft: Draft | undefined): readonly Edit[] =>
  (draft?.edits ?? []).filter(
    ({ path: [, name = ""] }) => STREAM_DEVICE.includes(name) || schema.properties?.[name]?.["x-dev"],
  );
