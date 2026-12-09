import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listUnits } from "../../core/api/gen/contract";

interface Wanted {
  implements?: readonly string[] | undefined;
  kinds?: readonly string[] | null | undefined;
  /** Только под этим объектом */
  parent?: string | undefined;
  q?: string;
  limit?: number;
}
const FOUND = 100;

/** Объекты по профилю, виду и словам: первая сотня, остальное — поиском. */
export function useUnitsOf(wanted: Wanted | null) {
  const { data } = useQuery({
    queryKey: ["units", "rules", wanted],
    enabled: wanted !== null,
    staleTime: 10_000,
    placeholderData: keepPreviousData,
    queryFn: () =>
      listUnits({
        limit: wanted?.limit ?? FOUND,
        ...(wanted?.implements && { implements: wanted.implements.join(",") }),
        ...(wanted?.kinds && { kind: wanted.kinds.join(",") }),
        ...(wanted?.parent && { parentId: wanted.parent }),
        ...(wanted?.q && { q: wanted.q }),
      }),
  });
  return { units: data?.items ?? [], more: data?.nextCursor !== undefined };
}
