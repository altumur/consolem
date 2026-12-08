import { useQuery } from "@tanstack/react-query";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { groupPlace } from "../../core/units/group";
import { unitQuery } from "../../core/units/queries";
import { useTreeView } from "../useTree";
import type { Scope } from "./rows";

/** Срез «Детекторы» открыт на домене, папке или сервере: чьи детекторы показать. null — карточка объекта. */
export function useDetectorScope(open: string | undefined): Scope {
  const system = useSystem();
  const on = useTreeView().slice === "det";
  const group = open === undefined ? null : groupPlace(open);
  const unit = useQuery({ ...unitQuery(open ?? ""), enabled: on && open !== undefined && !group }).data;
  if (!on) return null;
  if (group) return group.group === "nofolder" ? { of: "nofolder", domainId: group.domainId } : null;
  if (!unit) return null;
  if (isOf(system, unit.kind, "core.domain/1")) return { of: "domain", domainId: unit.uid };
  if (isOf(system, unit.kind, "core.folder/1")) return { of: "folder", uid: unit.uid };
  if (isOf(system, unit.kind, "vms.server/1")) return { of: "server", uid: unit.uid };
  return null;
}
