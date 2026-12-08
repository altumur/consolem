import { ipNumber } from "./addresses";

type GbtError = "empty" | "noServer" | "device" | "port" | "portRange" | "server" | "tail" | "slash" | "local" | "ip";
interface GbtAddress {
  device: string;
  ports: string;
  server: string;
  local: string;
  outer: string;
  /** SIP-сервер: у всех устройств одного сервера он должен совпадать */
  sip: string;
}

/** Адрес GB/T28181: [gbt://]устройство[/порт]@сервер[-локальный IP[/внешний IP]]. */
export function parseGbt(text: string): GbtAddress | { error: GbtError } {
  if (!text.trim()) return { error: "empty" };
  const [, device, ports, rest] = /^(?:gbt:\/\/)?([^/@]*)(?:\/([^@]*))?@(.*)$/i.exec(text.trim()) ?? [];
  if (device === undefined || rest === undefined) return { error: "noServer" };
  if (!/^\d{20}$/.test(device)) return { error: "device" };
  if (ports !== undefined) {
    const [, first, last] = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(ports) ?? [];
    if (first === undefined) return { error: "port" };
    const from = Number(first);
    const to = Number(last ?? first);
    if (from < 1 || to > 65535 || from > to) return { error: "portRange" };
  }
  const [, server = "", tail] = /^([^-]*)(?:-(.*))?$/.exec(rest) ?? [];
  if (!/^\d{20}$/.test(server)) return { error: "server" };
  const [local = "", outer] = (tail ?? "").split("/");
  if (tail !== undefined && !local && !outer) return { error: "tail" };
  if (outer === "") return { error: "slash" };
  if (local && ipNumber(local) === null) return { error: "local" };
  if (outer && ipNumber(outer) === null) return { error: "ip" };
  return { device, ports: (ports ?? "").replace("-", "–"), server, local, outer: outer ?? "", sip: rest };
}

/** Кто ещё подключён по GB/T28181. */
export interface SipUser {
  name: string;
  ip: string;
  port: string;
  /** null — любой */
  serverId: string | null;
}
interface Sip {
  sip: string;
  port: string;
  names: string[];
}
const keyOf = (sip: string, port: string) => `${sip}|${Number(port) || 5060}`;

/** SIP-сервер, принятый на сервере: он у большинства. same и diff — у скольких такой же и другой. */
export function sipOnServer(users: readonly SipUser[], serverId: string, mine: { sip: string; port: string }) {
  const all = new Map<string, Sip>();
  for (const u of users) {
    const address = parseGbt(u.ip);
    if ("error" in address || (u.serverId !== null && u.serverId !== serverId)) continue;
    const key = keyOf(address.sip, u.port);
    const sip = all.get(key) ?? { sip: address.sip, port: u.port || "5060", names: [] };
    sip.names.push(u.name || address.device);
    all.set(key, sip);
  }
  const key = keyOf(mine.sip, mine.port);
  const [ref] = [...all.values()].sort((a, b) => b.names.length - a.names.length);
  const same = all.get(key)?.names.length ?? 0;
  const total = [...all.values()].reduce((n, s) => n + s.names.length, 0);
  return { ref, same, diff: total - same, fits: !ref || keyOf(ref.sip, ref.port) === key };
}
