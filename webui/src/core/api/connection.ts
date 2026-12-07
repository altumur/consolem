import type { Subscribe } from "./liveStream";
import type { Raw } from "./request";
import { apiStatus } from "./status";

// Связь с сервером: клиент api/client.js и, в сборке demo, встроенный сервер api/server.js. Оба — обычные скрипты,
// страница подключает их раньше приложения (tools/vite-api-files.ts).

interface ApiClient {
  raw: Raw;
  subscribe: Subscribe;
}
interface ClientOptions {
  baseUrl?: string;
  server?: object;
  latency: number;
  onUnauthorized?: () => void;
}
interface Fixture {
  reference: { capabilities: { operations: string[] } };
}
declare global {
  interface Window {
    ConsolemApi?: { create(opts: ClientOptions): ApiClient };
    ConsolemServer?: {
      create(opts: { fixture: Fixture; fixtures: Record<string, Fixture>; openapi: unknown }): object;
    };
    CONSOLEM_FIXTURES?: Record<string, Fixture>;
    CONSOLEM_OPENAPI?: unknown;
  }
}

/** Адрес API: ?api=… страницы, затем <meta name="consolem-api">. Нет ни того ни другого — встроенный сервер. */
export function apiAddress(search: string, metas: Iterable<{ name: string; content: string }>): string | null {
  const fromSearch = new URLSearchParams(search).get("api");
  if (fromSearch) return fromSearch;
  for (const m of metas) if (m.name === "consolem-api" && m.content) return m.content;
  return null;
}

function connect(): ApiClient {
  const { ConsolemApi, ConsolemServer, CONSOLEM_FIXTURES: fixtures } = window;
  if (!ConsolemApi) throw new Error("Не загружен клиент API (client.js)");
  const params = new URLSearchParams(location.search);
  const latency = Number(params.get("latency")) || 0;
  // eslint-disable-next-line no-restricted-syntax -- адрес API страница отдаёт только тегом meta
  const baseUrl = apiAddress(location.search, document.head.getElementsByTagName("meta"));
  if (baseUrl) {
    const onUnauthorized = () => {
      apiStatus.setState({ loggedOut: true });
    };
    return ConsolemApi.create({ baseUrl, latency, onUnauthorized });
  }
  const fixture = fixtures?.[params.get("fixture") ?? "demo"] ?? fixtures?.["demo"];
  if (!ConsolemServer || !fixtures || !fixture) throw new Error("Нет адреса API и встроенного сервера");
  // ?drop=op1,op2 — система, которая не объявила эти операции
  const drop = new Set((params.get("drop") ?? "").split(",").filter(Boolean));
  const start = drop.size ? structuredClone(fixture) : fixture;
  if (drop.size) {
    const { capabilities } = start.reference;
    capabilities.operations = capabilities.operations.filter((op) => !drop.has(op));
  }
  const server = ConsolemServer.create({ fixture: start, fixtures, openapi: window.CONSOLEM_OPENAPI });
  return ConsolemApi.create({ server, latency });
}

/** Одна связь на страницу: у встроенного сервера данные живут в ней. */
export const connection = (() => {
  let client: ApiClient | undefined;
  return (): ApiClient => (client ??= connect());
})();
