import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { findUnits } from "../../core/units/lists";
import { useSystem } from "../../core/kinds/SystemProvider";
import { isGbt, plainAddress } from "./device";
import { useSipUsers } from "./GbtNote";
import { addressOf, planIssues, type Issue } from "./issues";
import { useAdd } from "./store";
import { useFacts } from "./useFacts";

const CHECKED = 100;

/** Ошибки и предупреждения строк плана. */
export function usePlanIssues() {
  const system = useSystem();
  const rows = useAdd((s) => s.rows);
  const domainId = useAdd((s) => s.domainId);
  const facts = useFacts(domainId);
  const sips = useSipUsers(rows.some((r) => isGbt(system, r.device)));
  // Найденное в сети сервер уже сверил со своими объектами
  const ips = rows.flatMap(({ device: d, domainId: at, source }) =>
    source !== "net" && at === domainId && d.ip && plainAddress(system, d) ? [d.ip.trim()] : [],
  );
  const open = useAdd((s) => s.step === "plan");
  const busy = new Set(
    useTaken(open ? ips : [], "ip,port", domainId).map(({ ip, port }) => `${String(ip)}:${Number(port ?? 80)}`),
  );
  const ids = rows.map((r) => r.device.identifier.trim()).filter(Boolean);
  const named = useTaken(open ? ids : [], "identifier", domainId);
  return planIssues(system, rows, {
    offline: facts.offline,
    schedules: new Set(facts.schedules.map((s) => s.id)),
    taken: new Set(rows.map((r) => addressOf(r.device)).filter((a) => busy.has(a))),
    ids: new Set(named.map(({ identifier }) => String(identifier))),
    sips: sips.known,
  });
}

/** Занятый ID — у самого поля, ещё до плана. others — ID соседних строк. */
export function useTakenId(id: string, domainId: string, others: readonly string[] = []): Issue[] {
  const own = id.trim();
  const found = useTaken(own ? [own] : [], "identifier", domainId);
  if (!own || !(others.includes(own) || found.some(({ identifier }) => String(identifier) === own))) return [];
  return [{ bad: true, key: "add.err.identifierUsed", values: { id: own }, field: "identifier" }];
}

/** Свойства объектов, у которых нашлось одно из значений. Длинный план не проверяем: на каждое — запрос. */
function useTaken(values: readonly string[], fields: string, domainId: string): readonly Record<string, unknown>[] {
  const list = [...new Set(values)].slice(0, CHECKED);
  const { data } = useQuery({
    queryKey: ["add", "taken", domainId, fields, list],
    enabled: list.length > 0,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }): Promise<Record<string, unknown>[]> => {
      const found = await Promise.all(list.map((q) => findUnits({ q, domainId, fields }, 50, signal)));
      return found.flat().map((u) => u.properties);
    },
  });
  return (list.length && data) || [];
}
