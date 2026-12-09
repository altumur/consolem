import { compareText } from "../../core/i18n/compare";
import { useQuery } from "@tanstack/react-query";
import { listOperations } from "../../core/api/gen/contract";
import type { Operation } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";

async function running(): Promise<Operation[]> {
  const out: Operation[] = [];
  let cursor: string | null | undefined;
  do {
    const page = await listOperations({ limit: 200, ...(cursor && { cursor }) });
    out.push(...page.items.filter((o) => o.state !== "done"));
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

/** Серверы, которые войдут в домен, когда с ними появится связь. */
export function useWaiting(domainId: string) {
  const { can } = useSystem();
  const { data } = useQuery({
    queryKey: ["operations", "running"],
    enabled: can("listOperations"),
    refetchInterval: 30_000,
    queryFn: running,
  });
  const waits = (data ?? []).flatMap((operation) =>
    operation.items
      .filter((i) => i.state === "wait" && i.waitsFor === "link")
      .map((i) => ({ operation, uid: i.targetId })),
  );
  const servers = useQuery({ ...unitsQuery({ implements: "vms.server/1", domainId }), enabled: waits.length > 0 }).data;
  return waits
    .flatMap(({ operation, uid }) => {
      const unit = servers?.find((s) => s.uid === uid);
      return unit ? [{ operation, unit }] : [];
    })
    .toSorted((a, b) => compareText(a.operation.createdAt, b.operation.createdAt));
}
