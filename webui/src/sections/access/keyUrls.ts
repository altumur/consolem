import { isRecord } from "../../core/draft/draft";

interface Key {
  id: string;
  secret: string;
}
type Properties = Readonly<Record<string, unknown>> | undefined;
const login = ({ id, secret }: Key) => `${encodeURIComponent(id)}:${encodeURIComponent(secret)}`;
const hostOf = (p: Properties) => (typeof p?.["ip"] === "string" && p["ip"]) || "localhost";
const camera = (place: string) => `${place}/DeviceIpint.N/SourceEndpoint.video:0:0`;

/** Образец адреса потока: сервер — первый, камеру подставляет человек. */
export const rtspsUrl = (key: Key, properties: Properties, place: string) =>
  `rtsps://${login(key)}@${hostOf(properties)}/hosts/${camera(place)}`;
/** null — веб-сервер выключен. */
export function httpsUrl(key: Key, properties: Properties, place: string): string | null {
  const web = isRecord(properties?.["webServer"]) ? properties["webServer"] : {};
  if (web["enabled"] === false) return null;
  const port = Number(web["httpsPort"] ?? 443);
  const prefix = (typeof web["urlPrefix"] === "string" && web["urlPrefix"].trim()) || "/";
  return `https://${login(key)}@${hostOf(properties)}${port === 443 ? "" : `:${port}`}${prefix.replace(/\/?$/, "/")}live/media/${camera(place)}`;
}
