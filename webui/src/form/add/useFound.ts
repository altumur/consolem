import type { DiscoveryCandidate } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { fromCandidate, isCamera, newDevice, type Device } from "./device";
import { editAdd, useAdd, wizard } from "./store";
import type { Facts } from "./useFacts";
import { usePush } from "./usePush";

/** Правка найденного до плана. */
export const editCandidate = (id: string, device: Device) =>
  wizard.setState(({ edits }) => ({ edits: { ...edits, [id]: device } }));

/** Найденное как будущие устройства. bare — логин и пароль вводит человек. */
export function useFound(facts: Facts, rows: readonly DiscoveryCandidate[], searched: string, bare = false) {
  const system = useSystem();
  const push = usePush();
  const { edits, rows: plan, done, foundConfig, send, marked } = useAdd((s) => s);
  const planned = new Set(plan.map((r) => r.candidateId));
  const known = new Set(facts.servers.map((s) => s.uid));
  // Найденное встаёт на сервер, который его видит
  const serverOf = (c: DiscoveryCandidate) =>
    searched || (c.serverId && known.has(c.serverId) ? c.serverId : facts.firstServer);
  const deviceOf = (c: DiscoveryCandidate): Device => {
    const own = edits[c.id];
    const archive = isCamera(system, c.type) ? (facts.archives(serverOf(c))[0]?.uid ?? "") : "";
    const { login, password, ...seen } = fromCandidate(c);
    return newDevice({
      ...seen,
      ...(!bare && { login, password }),
      archive,
      record: archive ? "motion" : "none",
      ...own,
    });
  };
  const isFree = (c: DiscoveryCandidate) => c.support !== "bad" && !planned.has(c.id) && done[c.id] === undefined;
  const put = (list: readonly DiscoveryCandidate[]) => {
    push(
      list.map((c) => {
        const device = { ...deviceOf(c), config: foundConfig, send };
        // Хранилище другого сервера ведёт на этот сервер и камеру
        const serverId = facts.archiveServer(device.archive) || serverOf(c);
        return { source: "net", device, serverId, domainId: facts.domainId, candidateId: c.id };
      }),
    );
    editAdd({ marked: new Set([...marked].filter((id) => !list.some((c) => c.id === id))) });
  };
  return { rows, deviceOf, serverOf, put, isFree };
}
