import type { Draft, Edit } from "../core/draft/draft";
import type { FieldSchema } from "./schema";

export const SEND_PATH = ["properties", "streamsMode"];
// У потока эти параметры тоже хранит устройство, хотя схема их не помечает
const STREAM_DEVICE = ["res", "fps"];

/** Правки параметров устройства в черновике. */
export const deviceEdits = (schema: FieldSchema, draft: Draft | undefined): readonly Edit[] =>
  (draft?.edits ?? []).filter(({ path: [, name = ""] }) => schema.properties?.[name]?.["x-dev"]);

export const streamDeviceEdits = (schema: FieldSchema, draft: Draft | undefined): readonly Edit[] =>
  (draft?.edits ?? []).filter(
    ({ path: [, name = ""] }) => STREAM_DEVICE.includes(name) || schema.properties?.[name]?.["x-dev"],
  );
