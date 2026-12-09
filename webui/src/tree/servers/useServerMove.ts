import { useQueryClient } from "@tanstack/react-query";
import { createAction } from "../../core/api/action";
import { createOperation } from "../../core/api/gen/contract";
import type { Operation, OperationItemRequest, OperationRequest, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { nav } from "../../core/nav/nav";
import { track } from "../../core/ops/queue";
import { unallocId } from "../../core/units/group";

// Найденная камера после приёма — камера системы: сервер ведёт и её правило записи по движению
const start = createAction<OperationRequest & { rules: boolean }, Operation>(({ rules, ...body }) =>
  createOperation(body, rules ? { autoRules: true } : undefined),
);

export const fingerprintOf = ({ status }: Unit): string => {
  const print = status?.observed?.["fingerprint"];
  return typeof print === "string" ? print : "";
};
export const isAllocated = ({ properties }: Unit) => properties["allocated"] !== false;
export const isCameraBox = ({ status }: Unit) => status?.observed?.["class"] === "camera";
export const isOffline = ({ status }: Unit) => status?.link === "offline";

interface Moved {
  ok: number;
  /** Первый отказ */
  reason: string | null;
  /** Отказы по uid */
  failed: ReadonlyMap<string, string>;
  /** Сколько войдёт в домен, когда появится связь */
  waiting: number;
}
/** Серверы в домен (domainId) или из него (null). waitLink — серверы без связи ждут её. */
export function useServerMove() {
  const t = useT();
  const client = useQueryClient();
  const problemText = useProblemText();
  const { feature } = useSystem();
  const part = async (servers: readonly Unit[], domainId: string | null, waitLink: boolean): Promise<Moved> => {
    const items = servers.map((s): OperationItemRequest => {
      if (domainId === null) return { uid: s.uid, move: null };
      const fingerprint = fingerprintOf(s);
      return {
        uid: s.uid,
        move: domainId,
        // Незнакомое поле шага система отклонит: флаг — только по признаку
        ...(feature("moveCheckLicense") && { checkLicense: true }),
        ...(waitLink && { waitLink }),
        ...(fingerprint && { params: { fingerprint } }),
      };
    });
    try {
      const started = await start({
        items,
        expectedVersions: Object.fromEntries(servers.map((s) => [s.uid, s.version])),
        wait: true,
        rules: feature("autoRules"),
      });
      // Дальше ждёт сервер системы: следить за операцией незачем
      const waiting = started.items.filter((i) => i.state === "wait" && i.waitsFor === "link").length;
      if (waiting) return { ok: started.ok, reason: null, failed: new Map(), waiting };
      const title = t(domainId === null ? "server.exclude.title" : "server.accept.title");
      const op = await track(title, started, new Map(servers.map((s) => [s.uid, s.name])));
      // Найденная камера после приёма — новый объект: открытая карточка прежнего переходит на него
      const { place, go } = nav.getState();
      const created = op.items.find((i) => i.targetId === place.node)?.createdId;
      if (created) go({ ...place, node: created, tab: "gen" });
      const failed = new Map(
        op.items
          .filter((i) => i.state === "fail")
          .map((i) => [i.targetId, problemText({ code: i.code ?? "", ...(i.params && { params: i.params }) })]),
      );
      return { ok: op.ok, reason: [...failed.values()][0] ?? null, failed, waiting: 0 };
    } catch (e) {
      const reason = problemText(e);
      return { ok: 0, reason, failed: new Map(servers.map((s) => [s.uid, reason])), waiting: 0 };
    }
  };
  return async (servers: readonly Unit[], domainId: string | null, wait = false): Promise<Moved> => {
    const waitLink = wait && feature("moveWaitLink");
    // Сервер без связи — своей операцией: «Отменить» отменяет только его
    const alone = waitLink ? servers.filter(isOffline) : [];
    const rest = servers.filter((s) => !alone.includes(s));
    const all: Moved[] = [];
    for (const list of [rest, ...alone.map((s) => [s])])
      if (list.length) all.push(await part(list, domainId, waitLink));
    for (const key of ["tree", "unit", "units", "licenses", "operations"])
      void client.invalidateQueries({ queryKey: [key] });
    return {
      ok: all.reduce((n, m) => n + m.ok, 0),
      reason: all.find((m) => m.reason)?.reason ?? null,
      failed: new Map(all.flatMap((m) => [...m.failed])),
      waiting: all.reduce((n, m) => n + m.waiting, 0),
    };
  };
}

/** Место, где сервер остаётся после исключения. */
export const placeAfterExclude = ({ domainId }: Unit) => (domainId ? unallocId(domainId) : undefined);
