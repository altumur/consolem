// Ключ общий с прежней консолью: у каких видов открывать сразу «Все параметры»
const KEY = "cfg.formAll";
function read(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}
/** Открыта ли форма по схеме: так сказано в месте, а нет — по памяти вида. */
export const showsAll = (form: string | undefined, kind: string) =>
  form === undefined ? read()[kind] === true : form === "all";
export function keepAll(kind: string, all: boolean) {
  localStorage.setItem(KEY, JSON.stringify({ ...read(), [kind]: all || undefined }));
}
