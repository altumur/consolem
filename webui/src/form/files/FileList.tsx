import { useT } from "../../core/i18n/I18n";
import { ApiError } from "../../core/api/problem";
import type { MessageKey } from "../../core/i18n/languages";
import { FileRow } from "./FileRow";
import { samePath } from "./paths";
import type { FileItem, FileSource, useFolder } from "./readFolder";
import { useFolderProblem } from "./useFolderProblem";
import type { KeyboardEvent } from "react";

interface Props {
  read: ReturnType<typeof useFolder>;
  items: readonly FileItem[];
  /** Открытая папка */
  at: string;
  q: string;
  server: string | undefined;
  source: FileSource;
  picked: string;
  foldersOnly: boolean;
  empty: MessageKey;
  onPick: (item: FileItem) => void;
  onOpen: (item: FileItem) => void;
  onUp: () => void;
  /** Папка изменилась, пока её листали */
  onStale: () => void;
}
export function FileList(props: Props) {
  const { read, items, at, q, server, source, picked, foldersOnly, empty, onPick, onOpen, onUp, onStale } = props;
  const t = useT();
  const problem = useFolderProblem(server);
  const more = async () => {
    const { error } = await read.fetchNextPage();
    if (!(error instanceof ApiError) || error.problem?.code !== "INVALID_CURSOR") return;
    onStale();
    await read.refetch();
  };
  return (
    <div
      className="sp-list"
      role="listbox"
      tabIndex={-1}
      aria-label={at}
      aria-busy={read.isPending}
      onScroll={({ currentTarget: el }) => {
        const end = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
        if (end && read.hasNextPage && !read.isFetching && !read.error) void more();
      }}
      onKeyDown={(e) => moveFocus(e, onUp)}
    >
      {read.isPending ? (
        <div className="sub sp-msg">{t("stor.folder.reading")}</div>
      ) : read.isSuccess && !items.length ? (
        <div className="sub sp-msg">{t(q ? "files.notFound" : empty)}</div>
      ) : (
        <>
          {at === "" && !source.nas && <div className="sp-grp">{t("stor.folder.disks")}</div>}
          {items.map((item) => (
            <FileRow
              key={item.path}
              item={item}
              q={q}
              on={picked !== "" && samePath(item.path, picked)}
              disabled={foldersOnly && item.type === "file"}
              serverId={source.serverId}
              onPick={() => onPick(item)}
              onOpen={() => onOpen(item)}
            />
          ))}
          {read.isFetchingNextPage && <div className="sub sp-msg">{t("stor.folder.reading")}</div>}
        </>
      )}
      {read.error && (
        <div className="bk-hint bk-bad sp-msg" role="alert">
          {problem(read.error, at)}
        </div>
      )}
    </div>
  );
}

function moveFocus(e: KeyboardEvent<HTMLElement>, onUp: () => void) {
  if (e.key === "Backspace") {
    e.preventDefault();
    onUp();
  }
  const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const rows = [...e.currentTarget.children].filter((x) => x instanceof HTMLButtonElement && !x.disabled);
  const now = rows.findIndex((x) => x === e.target);
  const next = rows.at((now < 0 && step < 0 ? 0 : now + step) % rows.length);
  if (next instanceof HTMLElement) next.focus();
}
