import { useQuery } from "@tanstack/react-query";
import { listUnits } from "../core/api/gen/contract";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { DeleteDialog } from "./DeleteDialog";
import { DomainDeleteDialog } from "./DomainDeleteDialog";
import { ExcludeDialog } from "./servers/ExcludeDialog";
import { isAllocated } from "./servers/useServerMove";

/** Убрать объекты: серверы — исключить из домена, домен — с переносом содержимого, остальное — удалить. */
export function RemoveDialog({ ids, onClose }: { ids: readonly string[]; onClose: () => void }) {
  const system = useSystem();
  // Серверов и доменов столько не бывает
  const many = ids.length > system.limits.idsMax;
  const { data, isPending } = useQuery({
    queryKey: ["units", "remove", ids],
    enabled: !many,
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => (await listUnits({ ids: ids.join(",") })).items,
  });
  if (isPending && !many) return null;
  const units = data ?? [];
  const all = (profile: string) => units.length > 0 && units.every((u) => isOf(system, u.kind, profile));
  if (all("vms.server/1") && units.every(isAllocated)) return <ExcludeDialog servers={units} onClose={onClose} />;
  if (all("core.domain/1") && units.length === 1 && units[0])
    return <DomainDeleteDialog domain={units[0]} onClose={onClose} />;
  return <DeleteDialog ids={ids} onClose={onClose} />;
}
