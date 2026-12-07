import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { getUnitSchema } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useSystem } from "../core/kinds/SystemProvider";
import { asFields, unknownFields, type FieldSchema } from "./schema";

/** Схема объекта: своя (schemaPerUnit) или вида. Описания вида нет — свойства как пришли. undefined — ещё читается. */
export function useUnitSchema(unit: Unit): FieldSchema | undefined {
  const { kinds, can } = useSystem();
  const kind = kinds.get(unit.kind);
  const own = kind?.schemaPerUnit === true && can("getUnitSchema");
  const read = useQuery({
    queryKey: ["unit", unit.uid, "schema", unit.version],
    enabled: own,
    placeholderData: (was) => was,
    queryFn: () => getUnitSchema(unit.uid),
  });
  return useMemo(() => {
    if (!kind) return unknownFields(unit.properties);
    if (own && read.data) return asFields(read.data);
    return own && read.isPending ? undefined : asFields(kind.schema);
  }, [kind, own, read.data, read.isPending, unit.properties]);
}
