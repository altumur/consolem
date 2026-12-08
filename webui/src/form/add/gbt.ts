import { ipNumber } from "./addresses";

export type GbtError = "empty" | "noServer" | "device" | "port" | "server" | "tail" | "ip";

/**
 * Адрес GB/T28181: [gbt://]устройство[/порт]@сервер[-локальный IP[/внешний IP]].
 * sip — SIP-сервер: у всех устройств одного сервера он должен совпадать.
 */
export function parseGbt(text: string): { sip: string } | { error: GbtError } {
  if (!text.trim()) return { error: "empty" };
  const [, device, ports, rest] = /^(?:gbt:\/\/)?([^/@]*)(?:\/([^@]*))?@(.*)$/i.exec(text.trim()) ?? [];
  if (device === undefined || rest === undefined) return { error: "noServer" };
  if (!/^\d{20}$/.test(device)) return { error: "device" };
  if (ports !== undefined && !goodPorts(ports)) return { error: "port" };
  const [, server = "", tail] = /^([^-]*)(?:-(.*))?$/.exec(rest) ?? [];
  if (!/^\d{20}$/.test(server)) return { error: "server" };
  if (tail !== undefined) {
    const [local = "", outer] = tail.split("/");
    if ((!local && !outer) || outer === "") return { error: "tail" };
    if ([local, outer].some((ip) => ip && ipNumber(ip) === null)) return { error: "ip" };
  }
  return { sip: rest };
}

function goodPorts(text: string): boolean {
  const [, first, last] = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(text) ?? [];
  const from = Number(first);
  const to = Number(last ?? first);
  return from >= 1 && to <= 65535 && from <= to;
}
