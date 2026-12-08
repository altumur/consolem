/** Строка из свойства; нет её — пусто. */
export const textOf = (v: unknown): string => (typeof v === "string" ? v : "");
