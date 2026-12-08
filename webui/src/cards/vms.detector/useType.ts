import type { Unit } from "../../core/api/gen/contract.schemas";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { asFields } from "../../form/schema";

/** Вид детектора словами. */
export function useType(unit: Unit): string {
  const text = useText();
  const { kinds } = useSystem();
  const fields = asFields(kinds.get(unit.kind)?.schema).properties;
  const label = (name: string) => {
    const code = unit.properties[name];
    return typeof code === "string" ? text(fields?.[name]?.["x-enum-labels"]?.[code]) || code : "";
  };
  return (unit.properties["detectorKind"] === "other" && label("analyticsKind")) || label("detectorKind");
}
