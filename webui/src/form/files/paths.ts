/** Сетевая папка: \\сервер\папка или //сервер/папка. */
export const isNet = (path: string) => /^(\\\\|\/\/)/.test(path.trim());
const isFull = (path: string) => /^([A-Za-z]:|\\\\|\/)/.test(path.trim());

/** Один и тот же путь, как бы его ни записали. */
export const samePath = (a: string, b: string) => pathKey(a) === pathKey(b);
const pathKey = (path: string) => path.trim().replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();

/** Сервер NAS из пути: \\nas01. */
export const nasRoot = (path: string) => /^(?:\\\\|\/\/)[^\\/]+/.exec(path.trim())?.[0] ?? null;

/** Папка выше; у корня — пустая строка. */
export function parentPath(path: string): string {
  const s = path.trim().replace(/[\\/]+$/, "");
  const at = Math.max(s.lastIndexOf("\\"), s.lastIndexOf("/"));
  if (at < 0 || /^\\\\[^\\]+$/.test(s)) return "";
  const up = s.slice(0, at);
  return /^[A-Za-z]:$/.test(up) ? `${up}\\` : up || "/";
}

/** Имя в папке → полный путь; полный путь — он сам. */
export function fullPath(dir: string, name: string): string {
  if (isFull(name) || !dir) return isFull(name) ? name : "";
  const sep = dir.includes("/") && !dir.includes("\\") ? "/" : "\\";
  return dir.replace(/[\\/]+$/, "") + sep + name;
}

export const lastName = (path: string) => path.slice(Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/")) + 1);
/** Имя, которое можно дать новой папке. */
export const isGoodName = (name: string) => !!name && !/[\\/:*?"<>|]/.test(name) && !/[. ]$/.test(name);
