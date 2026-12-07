/** Страница входа консоли: <meta name="consolem-login">. Нет её — стенд. */
export function loginPage(): string | null {
  // eslint-disable-next-line no-restricted-syntax -- адрес входа страница отдаёт только тегом meta
  for (const { name, content } of document.head.getElementsByTagName("meta"))
    if (name === "consolem-login" && content) return new URL(content, location.href).href;
  return null;
}
