export const PROTO = "setup/1";

export type Json = Record<string, unknown>;
export const isRecord = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
export const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
export const isId = (v: unknown): v is string => typeof v === "string" && v !== "";

/** Сообщение страницы. Поля пришли от чужого кода: проверяет тот, кто их читает. */
export type PageMessage = Readonly<Json> & { readonly type: string };
export type Handlers = Readonly<Record<string, (m: PageMessage) => void>>;
export type Post = (type: string, data: Json) => void;

/** Чья страница: объекта или раздела рельса. */
export interface Owner {
  uid: string | null;
  section: string | null;
  /** Подпись вида или раздела: кто спрашивает в окнах страницы */
  label: string;
}

/** Сообщение — только от окна рамки, только с её происхождения и только знакомой версии протокола. */
export function readMessage(
  e: Pick<MessageEvent, "source" | "origin" | "data">,
  win: unknown,
  from: string,
): PageMessage | null {
  if (!win || e.source !== win || e.origin !== from) return null;
  const data: unknown = e.data;
  return isRecord(data) && data["proto"] === PROTO && typeof data["type"] === "string" ? (data as PageMessage) : null;
}
