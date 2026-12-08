import type { JsonSchema } from "../core/api/gen/contract.schemas";
import { toPatch, type Draft, type Edit, type Path } from "../core/draft/draft";
import { isRecord, type Json } from "./messages";

/** Черновик объекта как правка к unit.properties (JSON Merge Patch). */
export function draftPatch(draft: Draft | undefined): Json {
  const edits = draft?.edits.filter((e) => e.path[0] === "properties") ?? [];
  return toPatch(edits.map(({ path, value }) => ({ path, to: value }))).properties ?? {};
}

/** Правка страницы → правки черновика: вложенный объект — по ключам, null снимает значение. */
export function patchEdits(patch: Json, at: Path = ["properties"]): Edit[] {
  return Object.entries(patch).flatMap(([key, value]) => {
    if (key === "__proto__") return [];
    const path = [...at, key];
    if (isRecord(value) && Object.keys(value).length) return patchEdits(value, path);
    return [{ path, value: value ?? undefined }];
  });
}

/** Что консоль берёт из правки: поля схемы вида, кроме readOnly и x-transient. */
export function splitPatch(schema: JsonSchema | undefined, patch: Json): { taken: Json; refused: string[] } {
  const fields = isRecord(schema?.["properties"]) ? schema["properties"] : {};
  const takes = (key: string) => {
    const field = Object.hasOwn(fields, key) ? fields[key] : null;
    return isRecord(field) && !field["readOnly"] && !field["x-transient"];
  };
  const entries = Object.entries(patch);
  return {
    taken: Object.fromEntries(entries.filter(([key]) => takes(key))),
    refused: entries.map(([key]) => key).filter((key) => !takes(key)),
  };
}
