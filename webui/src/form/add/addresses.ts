/** IPv4 числом; null — это не адрес. */
export function ipNumber(text: string): number | null {
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text.trim())?.slice(1).map(Number);
  if (!parts || parts.some((n) => n > 255)) return null;
  return parts.reduce((sum, n) => sum * 256 + n, 0);
}
export const ipText = (n: number) => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join(".");

export const RANGE_MAX = 500;
/** Адреса от первого до последнего; null — не диапазон или он слишком большой. */
export function ipRange(first: string, last: string): string[] | null {
  const a = ipNumber(first);
  const b = ipNumber(last);
  if (a === null || b === null || b < a || b - a >= RANGE_MAX) return null;
  return Array.from({ length: b - a + 1 }, (_, i) => ipText(a + i));
}

export interface RangeState {
  ips: string[] | null;
  /** Что не так с последним адресом */
  error: "ip" | "order" | "over" | null;
  n: number;
}
export function rangeState(first: string, last: string): RangeState {
  const a = ipNumber(first);
  const b = ipNumber(last);
  const n = a === null || b === null ? 0 : b - a + 1;
  const error =
    b === null ? (last.trim() ? "ip" : null) : a === null ? null : n < 1 ? "order" : n > RANGE_MAX ? "over" : null;
  return { ips: ipRange(first, last), error, n };
}

export interface Target {
  ip: string;
  port: number;
}
export interface Targets {
  targets: Target[];
  /** Чего не понять */
  bad: string[];
  /** Адресов больше предела: лишние отброшены */
  over: boolean;
}
export const SERVER_PORT = 20111;

/** Адреса серверов из текста: IP, диапазон 10.0.0.20-40, подсеть /24, порт через двоеточие. */
export function parseTargets(text: string, max: number): Targets {
  const found = new Map<string, Target>();
  const bad: string[] = [];
  let over = false;
  for (const word of text.split(/[\s,;]+/).filter(Boolean)) {
    const [, body = word, port] = /^(.*):(\d{1,5})$/.exec(word) ?? [];
    const span = spanOf(body);
    if (!span || Number(port) > 65535) {
      bad.push(word);
      continue;
    }
    for (let n = span.from; n <= span.to && !over; n++) {
      const target = { ip: ipText(n), port: Number(port) || SERVER_PORT };
      const key = `${target.ip}:${target.port}`;
      if (found.has(key)) continue;
      if (found.size >= max) over = true;
      else found.set(key, target);
    }
  }
  return { targets: [...found.values()], bad, over };
}

function spanOf(text: string): { from: number; to: number } | null {
  const [, net, bits] = /^([\d.]+)\/(\d{1,2})$/.exec(text) ?? [];
  if (net !== undefined) {
    const at = ipNumber(net);
    const size = 2 ** (32 - Number(bits));
    if (at === null || Number(bits) < 8 || Number(bits) > 32) return null;
    const start = at - (at % size);
    // Первый и последний адрес подсети — не адреса машин
    return size <= 2 ? { from: start, to: start + size - 1 } : { from: start + 1, to: start + size - 2 };
  }
  const [first = "", last] = text.split("-");
  const from = ipNumber(first);
  if (from === null) return null;
  if (last === undefined) return { from, to: from };
  const to = /^\d{1,3}$/.test(last) && Number(last) < 256 ? from - (from % 256) + Number(last) : ipNumber(last);
  return to === null || to < from ? null : { from, to };
}
