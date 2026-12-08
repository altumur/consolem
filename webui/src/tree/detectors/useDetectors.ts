import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { allUnits, unitsByIds, unitsQuery } from "../../core/units/lists";
import { asFields } from "../../form/schema";
import { rowsOf, type Scope } from "./rows";

const NONE: Unit[] = [];

/** Детекторы области вместе с камерами. */
export function useDetectors(scope: Scope) {
  const { limits } = useSystem();
  const domainId = scope && "domainId" in scope ? scope.domainId : undefined;
  const read = useQuery({
    queryKey: ["units", "detectors", domainId],
    staleTime: 0,
    queryFn: async () => {
      const list = await allUnits({ implements: "vms.detector/1", ...(domainId !== undefined && { domainId }) });
      const owners = await unitsByIds([...new Set(list.flatMap((d) => d.parentId ?? []))], limits.idsMax);
      return { list, owners: new Map(owners.map((u) => [u.uid, u])) };
    },
  });
  const folders = useQuery({ ...unitsQuery({ implements: "core.folder/1" }), enabled: scope?.of === "folder" });
  return {
    rows: read.data && rowsOf(read.data.list, read.data.owners, folders.data ?? NONE, scope),
    error: read.error,
    retry: () => void read.refetch(),
  };
}

/** Вид детектора словами. */
export function useTypeText() {
  const text = useText();
  const { kinds } = useSystem();
  return (unit: Unit, field = "detectorKind"): string => {
    const fields = asFields(kinds.get(unit.kind)?.schema).properties;
    const label = (name: string) => {
      const code = unit.properties[name];
      return typeof code === "string" ? text(fields?.[name]?.["x-enum-labels"]?.[code]) || code : "";
    };
    return (unit.properties[field] === "other" && label("analyticsKind")) || label(field);
  };
}
