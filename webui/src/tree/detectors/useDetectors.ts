import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useDomainChoice } from "../../core/domain/domain";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useText } from "../../core/i18n/useText";
import { allUnits, NO_KINDS, unitsByIds, unitsQuery } from "../../core/units/lists";
import { optionsOf } from "../../form/detectors/family";
import { useTypeText } from "../../form/detectors/useTypeText";
import { sliceUnits } from "../sliceUnits";
import { rowsOf, type DetectorRow, type Scope } from "./rows";

const NONE: Unit[] = [];

/** Детекторы области вместе с камерами, а объекты сервера — с серверами. scope undefined — читать не надо. */
export function useDetectors(scope: Scope | undefined) {
  const system = useSystem();
  const { limits, kinds } = system;
  const isServer = (u: Unit) => isOf(system, u.kind, "vms.server/1");
  const chosen = useDomainChoice();
  const domainId = scope && "domainId" in scope ? scope.domainId : (chosen ?? undefined);
  const kind = sliceUnits(kinds, "det")?.kinds.join(",") || NO_KINDS;
  const read = useQuery({
    queryKey: ["units", "detectors", domainId],
    enabled: scope !== undefined,
    staleTime: 0,
    queryFn: async () => {
      const list = await allUnits({ kind, ...(domainId !== undefined && { domainId }) });
      const owners = await unitsByIds([...new Set(list.flatMap((d) => d.parentId ?? []))], limits.idsMax);
      return { list, owners: new Map(owners.map((u) => [u.uid, u])) };
    },
  });
  const folders = useQuery({ ...unitsQuery({ implements: "core.folder/1" }), enabled: scope?.of === "folder" });
  return {
    rows:
      read.data && scope ? rowsOf(read.data.list, read.data.owners, folders.data ?? NONE, scope, isServer) : undefined,
    error: read.error,
    retry: () => void read.refetch(),
  };
}

/** Вид детектора словами. «Другой» встроенный: вид называет камера. */
export function useDetectorKind(): (row: DetectorRow) => string {
  const system = useSystem();
  const text = useText();
  const typeText = useTypeText();
  return ({ unit, owner }) => {
    if (!isOf(system, unit.kind, "vms.detector/1")) return text(system.kinds.get(unit.kind)?.label) || unit.kind;
    const { detectorKind, template } = unit.properties;
    const option = detectorKind === "other" && owner && optionsOf(owner).find((o) => o.template === template);
    return option ? option.name : typeText(unit);
  };
}
