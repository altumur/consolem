import type { MessageKey } from "../../core/i18n/languages";
import type { FileItem } from "./readFolder";
import { fullPath, isGoodName, lastName, parentPath, samePath } from "./paths";

export type Target =
  | { path: string; /** Имя, которого ещё нет: его создаст сервер */ fresh?: string }
  | { path: null; why: MessageKey; name?: string };

interface Where {
  mode: "folder" | "file";
  /** Открытая папка */
  path: string;
  typed: string;
  items: readonly FileItem[];
  /** Можно назвать то, чего ещё нет */
  allowNew: boolean;
}
/** Что выбрал человек: строка списка или набранный путь. */
export function pickTarget({ mode, path, typed, items, allowNew }: Where): Target {
  const text = typed.trim();
  const folder = mode === "folder";
  const full = fullPath(path, text);
  if (!text || !full)
    return { path: null, why: !folder ? "files.none.file" : path ? "files.none.folder" : "files.none.disk" };
  const hit = items.find((i) => samePath(i.path, full));
  const name = lastName(text);
  const isFresh = !hit && allowNew && path !== "" && isGoodName(name);
  if (!folder) {
    if (hit?.type === "file") return { path: full };
    return isFresh ? { path: full, fresh: name } : { path: null, why: "files.noFile", name };
  }
  if (hit?.type === "file") return { path: null, why: "stor.folder.why.notFolder", name: full };
  if (hit || (path && samePath(full, path))) return { path: full };
  const here = full === text ? samePath(parentPath(full), path) : true;
  return isFresh && here ? { path: full, fresh: name } : { path: null, why: "files.noFolder", name };
}
