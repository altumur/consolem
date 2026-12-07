import type { SetupUiLink } from "../core/api/gen/contract.schemas";

/** Адрес рамки: что открыть, от кого принимать сообщения и кому отправлять. */
export interface Address {
  url: string;
  sandbox: string;
  from: string;
  to: string;
}
export type AddressProblem = "none" | "bad" | "same";

/**
 * Адрес своей страницы (api/SETUP-UI.md, «Адрес и рамка»). Настоящая страница — с другого происхождения, чем консоль:
 * у её рамки есть allow-same-origin. Тестовая страница стенда — с того же: у неё allow-same-origin нет.
 * Любой другой адрес на происхождении консоли открыл бы странице консоль, поэтому это отказ.
 */
export function pageAddress(link: SetupUiLink, hint: string | undefined, base: string): Address | AddressProblem {
  const raw = link.url.trim();
  if (!raw) return "none";
  const url = parseUrl(raw, base);
  if (!url || !/^https?:$/.test(url.protocol)) return "bad";
  const home = new URL(base).origin;
  const relative = !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(raw);
  if (url.origin === home && (relative || url.href.startsWith(new URL("api/plugins/", base).href)))
    return { url: url.href, sandbox: "allow-scripts allow-forms", from: "null", to: "*" };
  const named = link.origin ?? hint;
  const origin = named ? parseUrl(named)?.origin : url.origin;
  if (url.origin === home || origin === home) return "same";
  if (!origin || origin === "null") return "bad";
  return { url: url.href, sandbox: "allow-scripts allow-forms allow-same-origin", from: origin, to: origin };
}

export function parseUrl(url: string, base?: string): URL | null {
  try {
    return new URL(url, base);
  } catch {
    return null;
  }
}
