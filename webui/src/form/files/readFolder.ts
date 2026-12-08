import { useInfiniteQuery } from "@tanstack/react-query";
import { runUnitAction } from "../../core/api/gen/contract";
import { runKind } from "../../core/ops/kindAction";
import { ApiError } from "../../core/api/problem";
import { isNet, nasRoot, parentPath, samePath } from "./paths";

/** Чьи папки: сервера или NAS, который подключает вид хранилища kind. */
export type FileSource = { serverId: string | null; nas?: { kind: string } };
export interface Login {
  login: string;
  password: string;
}
export interface FileItem {
  name: string;
  path: string;
  type: "drive" | "folder" | "file";
  sizeBytes?: number;
  freeBytes?: number;
  modifiedAt?: string;
  /** Хранилище, чей том лежит в папке */
  archiveId?: string;
}
interface Page {
  path: string;
  parentPath: string | null;
  items: FileItem[];
  nextCursor?: string;
  total?: number;
  space?: { freeBytes?: number; capacityBytes?: number };
  /** Папка, которой не нашли: показана ближайшая выше */
  missing?: string;
}
interface Ask extends Login {
  source: FileSource;
  path: string;
  q: string;
  /** Только папки или файлы с этими окончаниями; нет — всё */
  only: "folder" | readonly string[] | undefined;
}

async function readPage(ask: Ask, cursor: string | null): Promise<Page> {
  const { source, path, q, only, login, password } = ask;
  const key = { login, ...(password && { password }) };
  if (source.nas) {
    const { result } = await runKind(source.nas.kind, "listFolders", {
      params: { disk: path, ...key, ...(source.serverId !== null && { serverId: source.serverId }) },
    });
    const found = (result["items"] as FileItem[]).filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));
    const items = found.map((f) => ({ ...f, type: "folder" as const }));
    return { path, parentPath: samePath(path, nasRoot(path) ?? "") ? null : parentPath(path), items };
  }
  const answer = await runUnitAction(source.serverId ?? "", "files.list", {
    params: {
      path,
      ...(only === "folder" ? { type: "folder" } : only && { extensions: only }),
      ...(isNet(path) && login && key),
      ...(q && { q }),
      ...(cursor !== null && { cursor }),
    },
  });
  return ("result" in answer ? answer.result : { path, parentPath: null, items: [] }) as unknown as Page;
}

const isMissing = (e: unknown) => e instanceof ApiError && e.problem?.params?.["reason"] === "notFound";

/** Папка, а если её ещё нет, — ближайшая выше. */
async function readNear(ask: Ask, start: string): Promise<Page> {
  try {
    return await readPage(ask, null);
  } catch (e) {
    if (ask.source.nas || ask.path !== start || !start || !isMissing(e)) throw e;
    return { ...(await readPage({ ...ask, path: parentPath(start) }, null)), missing: start };
  }
}

/** Содержимое папки страницами. start — папка, с которой открыли окно. */
export function useFolder(ask: Ask, start: string) {
  return useInfiniteQuery({
    queryKey: ["folders", ask],
    gcTime: 0,
    retry: false,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => (pageParam === null ? readNear(ask, start) : readPage(ask, pageParam)),
    getNextPageParam: (page) => page.nextCursor ?? null,
  });
}
