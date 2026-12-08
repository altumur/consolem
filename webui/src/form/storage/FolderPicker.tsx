import { useInfiniteQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { runKindAction, runUnitAction } from "../../core/api/gen/contract";
import { ApiError } from "../../core/api/problem";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Icon } from "../../ui/Icon";
import { useSizeText } from "./size";

/** Папки сервера или папки NAS по учётной записи. */
export type FolderSource =
  { serverId: string | null } | { kind: string; login: string; password: string; serverId: string | null };

interface Folder {
  name: string;
  path: string;
  type: "drive" | "folder" | "file";
  sizeBytes?: number;
  freeBytes?: number;
}
interface Page {
  path: string;
  parentPath: string | null;
  items: Folder[];
  nextCursor?: string;
}

async function readFolder(source: FolderSource, path: string, q: string, cursor: string | null): Promise<Page> {
  if ("kind" in source) {
    const { kind, login, password, serverId } = source;
    const { result } = await runKindAction(kind, "listFolders", {
      params: { disk: path, login, ...(password && { password }), ...(serverId !== null && { serverId }) },
    });
    const items = (result["items"] as Folder[]).filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));
    return { path, parentPath: parentOf(path), items: items.map((f) => ({ ...f, type: "folder" })) };
  }
  const answer = await runUnitAction(source.serverId ?? "", "files.list", {
    params: { path, type: "folder", ...(q && { q }), ...(cursor !== null && { cursor }) },
  });
  return ("result" in answer ? answer.result : { path, parentPath: null, items: [] }) as unknown as Page;
}

// Выше \\сервер\папка подниматься некуда
function parentOf(path: string): string | null {
  const parts = path.replace(/[\\/]+$/, "").split(/[\\/]/);
  return parts.length > 4 ? parts.slice(0, -1).join(path.includes("\\") ? "\\" : "/") : null;
}

interface Props {
  source: FolderSource;
  start: string;
  onPick: (path: string) => void;
  onClose: () => void;
}
/** «Обзор…»: папка на сервере. Папки, которой ещё нет, можно вписать в путь. */
export function FolderPicker({ source, start, onPick, onClose }: Props) {
  const t = useT();
  const sizeText = useSizeText();
  const why = useFolderProblem();
  const [path, setPath] = useState(start);
  const [field, setField] = useState(start);
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const read = useInfiniteQuery({
    queryKey: ["folders", source, path, q],
    gcTime: 0,
    retry: false,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => readFolder(source, path, q, pageParam),
    getNextPageParam: (page) => page.nextCursor ?? null,
  });
  const pages = read.data?.pages ?? [];
  const parent = pages[0]?.parentPath ?? null;
  const into = (to: string) => {
    setPath(to);
    setField(to);
    setSearch("");
  };
  const onNas = "kind" in source;
  return (
    <Dialog
      title={t("stor.folder.title")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            primary
            disabled={!field.trim()}
            onClick={() => {
              onPick(field.trim());
              onClose();
            }}
          >
            {t("stor.folder.pick")}
          </Button>
        </>
      }
    >
      <div className="sp-bar">
        <Button small disabled={parent === null && (onNas || path === "")} onClick={() => into(parent ?? "")}>
          {t("stor.folder.up")}
        </Button>
        <span className="sp-path">{path || t("stor.folder.disks")}</span>
      </div>
      <input
        type="search"
        className="sp-q"
        placeholder={t("stor.folder.search")}
        aria-label={t("stor.folder.search")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="sp-list" aria-busy={read.isFetching} style={{ height: 280 }}>
        {read.isPending && <div className="sub sp-msg">{t("stor.folder.reading")}</div>}
        {read.error && (
          <div className="bk-hint bk-bad sp-msg" role="alert">
            {why(read.error, path)}
          </div>
        )}
        {pages
          .flatMap((p) => p.items)
          .map((f) => (
            <button
              key={f.path}
              type="button"
              className={f.type === "drive" ? "sp-row sp-drv" : "sp-row"}
              onClick={() => into(f.path)}
            >
              <span className="sp-nm">
                <Icon name={f.type === "drive" ? "hard-drive" : "folder"} />
                <span>{f.name}</span>
              </span>
              {f.freeBytes !== undefined && (
                <span className="sp-free">
                  {t("stor.folder.free", { free: sizeText(f.freeBytes), size: sizeText(f.sizeBytes) })}
                </span>
              )}
            </button>
          ))}
        {read.data && !pages.some((p) => p.items.length) && (
          <div className="sub sp-msg">{t(q ? "stor.folder.notFound" : "stor.folder.empty")}</div>
        )}
        {read.hasNextPage && (
          <Button small busy={read.isFetching} onClick={() => void read.fetchNextPage()}>
            {t("stor.showMore")}
          </Button>
        )}
      </div>
      <label style={{ display: "block", marginBlockStart: 10 }}>
        {t("stor.folder.path")}
        <input value={field} onChange={(e) => setField(e.target.value)} />
      </label>
    </Dialog>
  );
}

const REASONS = {
  format: "stor.folder.why.format",
  notFound: "stor.folder.why.notFound",
  notFolder: "stor.folder.why.notFolder",
  denied: "stor.folder.why.denied",
} as const;

/** Почему папка не открылась. */
function useFolderProblem() {
  const t = useT();
  const problemText = useProblemText();
  return (error: unknown, path: string) => {
    const problem = error instanceof ApiError ? error.problem : null;
    const reason = String(problem?.params?.["reason"]);
    if (problem?.code === "VALIDATION_FAILED" && reason in REASONS)
      return t(REASONS[reason as keyof typeof REASONS], { path });
    if (problem?.code === "CONNECTION_FAILED")
      return t(reason === "auth" ? "stor.folder.why.auth" : "stor.folder.why.net");
    return problemText(error);
  };
}
