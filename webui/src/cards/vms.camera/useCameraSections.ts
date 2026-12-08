import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import type { FieldSchema } from "../../form/schema";
import { useSchemaSections } from "../../form/schemaSections";
import { useSendMode } from "./sendMode";

/** Разделы параметров камеры на вкладке. */
export function useCameraSections(unit: Unit, schema: FieldSchema, tab: string) {
  const t = useT();
  return useSchemaSections(unit, schema, `tab.camera.${tab}`, {
    shut: !useSendMode(unit).on,
    empty: { "group.camera.ptz.washWiper": t("cam.ptz.noCommand") },
  });
}
