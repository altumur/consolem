import { useQueryClient } from "@tanstack/react-query";
import { createAction } from "../../core/api/action";
import { createOperation } from "../../core/api/gen/contract";
import type { Operation, OperationItemRequest, OperationRequest, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { nav } from "../../core/nav/nav";
import { track } from "../../core/ops/queue";
import { unallocId } from "../../core/units/group";

const start = createAction<OperationRequest, Operation>((body) => createOperation(body));

export const fingerprintOf = ({ status }: Unit): string => {
  const print = status?.observed?.["fingerprint"];
  return typeof print === "string" ? print : "";
};
export const isAllocated = ({ properties }: Unit) => properties["allocated"] !== false;

/** Серверы в домен (domainId) или из него (null). ok — сколько перенесено, reason — первый отказ. */
export function useServerMove() {
  const t = useT();
  const client = useQueryClient();
  const problemText = useProblemText();
  return async (servers: readonly Unit[], domainId: string | null): Promise<{ ok: number; reason: string | null }> => {
    const items = servers.map((s): OperationItemRequest => {
      if (domainId === null) return { uid: s.uid, move: null };
      const fingerprint = fingerprintOf(s);
      return { uid: s.uid, move: domainId, checkLicense: true, ...(fingerprint && { params: { fingerprint } }) };
    });
    try {
      const started = await start({
        items,
        expectedVersions: Object.fromEntries(servers.map((s) => [s.uid, s.version])),
        wait: true,
      });
      const title = t(domainId === null ? "server.exclude.title" : "server.accept.title");
      const op = await track(title, started, new Map(servers.map((s) => [s.uid, s.name])));
      // Найденная камера после приёма — новый объект: открытая карточка прежнего переходит на него
      const { place, go } = nav.getState();
      const created = op.items.find((i) => i.targetId === place.node)?.createdId;
      if (created) go({ ...place, node: created, tab: "gen" });
      const failed = op.items.find((i) => i.state === "fail");
      return {
        ok: op.ok,
        reason: failed
          ? problemText({ code: failed.code ?? "", ...(failed.params && { params: failed.params }) })
          : null,
      };
    } catch (e) {
      return { ok: 0, reason: problemText(e) };
    } finally {
      for (const key of ["tree", "unit", "units", "licenseKeys"]) void client.invalidateQueries({ queryKey: [key] });
    }
  };
}

/** Место, где сервер остаётся после исключения. */
export const placeAfterExclude = ({ domainId }: Unit) => (domainId ? unallocId(domainId) : undefined);
