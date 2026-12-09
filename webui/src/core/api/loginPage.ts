import { embedded, place } from "../place/place";

/** Страница входа консоли: login из config.json. null — входа нет: встроенный сервер или стенд с login: null. */
export function loginPage(): string | null {
  const { login } = place();
  if (embedded() || login === null) return null;
  return new URL(login, location.href).href;
}
