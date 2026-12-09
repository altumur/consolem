import type { Unit } from "../../core/api/gen/contract.schemas";
import { SERVER_PORT } from "../../form/add/addresses";

/** Ответ опроса адреса. */
export interface Probed {
  ip: string;
  port: number;
  status: "in-domain" | "found" | "dead";
  serverId: string | null;
  domainId: string | null;
}
export interface ServerRow extends Omit<Probed, "status"> {
  key: string;
  name: string;
  unit: Unit | undefined;
  /** net — сервер сам нашёлся в сети */
  status: Probed["status"] | "net";
}

/** Ответ команды probe; непонятное отбрасываем. */
export function readProbed(result: Record<string, unknown>): Probed[] {
  const items: unknown[] = Array.isArray(result["items"]) ? result["items"] : [];
  return items.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const { ip, port, status, serverId, domainId } = item as Partial<Record<keyof Probed, unknown>>;
    const known = status === "in-domain" || status === "found" || status === "dead";
    if (typeof ip !== "string" || typeof port !== "number" || !known) return [];
    const text = (v: unknown) => (typeof v === "string" ? v : null);
    return [{ ip, port, status, serverId: text(serverId), domainId: text(domainId) }];
  });
}

/** Опрошенные адреса, затем найденные в сети — без тех, что уже есть среди опрошенных. */
export function serverRows(
  unallocated: readonly Unit[],
  probed: readonly Probed[],
  /** Имена уже заведённых серверов: опрос нашёл сервер, который уже в домене */
  names: ReadonlyMap<string, string> = new Map(),
): ServerRow[] {
  const byId = new Map(unallocated.map((u) => [u.uid, u]));
  const seen = new Set(probed.map((p) => p.serverId));
  return [
    ...probed.map((p) => {
      const unit = byId.get(p.serverId ?? "");
      const name = unit?.name ?? names.get(p.serverId ?? "") ?? "";
      return { ...p, key: p.serverId ?? `${p.ip}:${p.port}`, name, unit };
    }),
    ...unallocated
      .filter((u) => !seen.has(u.uid))
      .map((unit): ServerRow => {
        const { ip, port } = unit.properties;
        return {
          key: unit.uid,
          name: unit.name,
          unit,
          ip: typeof ip === "string" ? ip : "",
          port: typeof port === "number" ? port : SERVER_PORT,
          status: "net",
          serverId: unit.uid,
          domainId: null,
        };
      }),
  ];
}
export const isNew = ({ status }: ServerRow) => status === "found" || status === "net";
