import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";

export const LIST_KINDS = ["facelist", "platelist"] as const;
export type ListKind = (typeof LIST_KINDS)[number];
/** Облачные службы, в которых ведут списки. */
export const SOURCES: Readonly<Record<string, string>> = {
  axxonnet: "AxxonNet",
  axxondata: "AxxonData",
  datacenter: "Axxon Datacenter",
};

/** Детекторы, которые сверяют со списком: выбран он сам или все списки его вида. */
export function useListUsers(domainId: string | null | undefined): (list: Unit) => Unit[] {
  const { kinds } = useSystem();
  const detectors = useQuery({
    ...unitsQuery({ implements: "vms.detector/1", domainId: domainId ?? "" }),
    enabled: !!domainId && hasProfile(kinds, "vms.detector/1"),
  }).data;
  return (list) =>
    (detectors ?? []).filter(({ properties: { checkLists, lists, detectorKind, analyticsKind } }) => {
      const kind = detectorKind === "lpr" ? "platelist" : /^face/.test(String(analyticsKind)) ? "facelist" : null;
      if (checkLists !== true || kind !== list.kind) return false;
      return !Array.isArray(lists) || !lists.length || lists.includes(list.uid);
    });
}
