import type { Unit } from "../../../core/api/gen/contract.schemas";
import type { Draft } from "../../../core/draft/draft";
import type { DraftStep } from "../../../core/draft/drafts";

interface Web {
  enabled: boolean;
  httpPort: number | undefined;
  httpsPort: number | undefined;
  urlPrefix: string | undefined;
  cors: boolean;
  recompress: boolean;
  rtspPort: number | undefined;
  rtspHttpPort: number | undefined;
  onvifPort: number | undefined;
  /** Нет поля — сервер не говорит */
  onvifEnabled?: boolean;
}
const DEFAULTS: Web = {
  enabled: true,
  httpPort: 80,
  httpsPort: 443,
  urlPrefix: "/",
  cors: false,
  recompress: false,
  rtspPort: 554,
  rtspHttpPort: 8554,
  onvifPort: 8081,
};
const PORTS = ["httpPort", "httpsPort", "rtspPort", "rtspHttpPort", "onvifPort"] as const;
export type Port = (typeof PORTS)[number];

const edits = (draft: Draft | undefined) => draft?.edits.filter((e) => e.path[1] === "webServer") ?? [];
/** Настройки веб-, RTSP- и ONVIF-сервера с правками черновика. */
export function webOf(unit: Unit, draft?: Draft): Web {
  const changed = Object.fromEntries(edits(draft).map((e) => [e.path[2] ?? "", e.value]));
  return { ...DEFAULTS, ...(unit.properties["webServer"] as Partial<Web> | undefined), ...changed };
}
/** Поле последней правки. */
export const lastEdit = (draft: Draft | undefined) => edits(draft).at(-1)?.path[2];

export const certificateOf = ({ status }: Unit) => status?.observed?.["webCertificate"] ?? null;
/** Шаг черновика с сертификатом и команды сервера */
export const CERT = "webcert";
export const SET = "webcert.set";
export const REMOVE = "webcert.remove";
/** Работает ли HTTPS; step — сертификат, который ждёт «Применить». */
export const hasHttps = (unit: Unit, step?: DraftStep) =>
  step ? step.item.action === SET : certificateOf(unit) !== null;
interface Reserved {
  from: number;
  to: number;
}
export const reservedOf = ({ status }: Unit) => status?.observed?.["webReservedPorts"] as Reserved | undefined;

export type WebError =
  | { type: "range" }
  | { type: "reserved"; from: number; to: number }
  | { type: "taken"; by: Port }
  | { type: "noSlash" }
  | { type: "space" };
/** Ошибки полей. Из двух одинаковых портов виноват тот, который правили последним, иначе второй. */
export function webErrors(web: Web, reserved?: Reserved, last?: string): Partial<Record<Port | "urlPrefix", WebError>> {
  const errors: Partial<Record<Port | "urlPrefix", WebError>> = {};
  const good: Port[] = [];
  for (const port of PORTS) {
    const n = web[port];
    if (n === undefined || !Number.isInteger(n) || n < 1 || n > 65535) errors[port] = { type: "range" };
    else if (reserved && n >= reserved.from && n <= reserved.to) errors[port] = { type: "reserved", ...reserved };
    else good.push(port);
  }
  for (const [i, port] of good.entries()) {
    const other = good.find((p) => p !== port && web[p] === web[port]);
    if (!other) continue;
    const same = good.filter((p) => web[p] === web[port]);
    const guilty = same.some((p) => p === last) ? port === last : good.indexOf(other) < i;
    if (guilty) errors[port] = { type: "taken", by: other };
  }
  if (!web.urlPrefix?.startsWith("/")) errors.urlPrefix = { type: "noSlash" };
  else if (/\s/.test(web.urlPrefix)) errors.urlPrefix = { type: "space" };
  return errors;
}

/** Адреса, по которым открывается веб-сервер. */
export function urls(web: Web, ip: string, https: boolean): string[] {
  if (!web.enabled) return [];
  const prefix = web.urlPrefix?.trim() ?? "";
  const address = (scheme: string, port: number | undefined, usual: number) =>
    `${scheme}://${ip || "localhost"}${port === undefined || port === usual ? "" : `:${port}`}${prefix.replace(/\/?$/, "/")}`;
  return [...(https ? [address("https", web.httpsPort, 443)] : []), address("http", web.httpPort, 80)];
}
