/** Запрос сгенерированного клиента. Ошибки, вход и повторы — шаг 2.1 плана. */
export async function send<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  return (await res.json()) as T;
}
