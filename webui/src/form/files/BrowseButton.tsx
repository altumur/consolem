import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { useNames } from "../RefField";
import { nasRoot } from "./paths";
import { ServerFiles, type FilesProps } from "./ServerFiles";

/** «Обзор…» у поля пути. Сервер не показывает папки — кнопки нет. */
export function BrowseButton(props: FilesProps) {
  const { mode, source, start, login } = props;
  const t = useT();
  const { kinds, can } = useSystem();
  const [open, setOpen] = useState(false);
  const server = useNames(source.serverId === null ? [] : [source.serverId]).get(source.serverId ?? "");
  const has = (kind: string, action: string) => kinds.get(kind)?.actions?.some((a) => a.id === action) === true;
  const able = source.nas
    ? can("runKindAction") && has(source.nas.kind, "listFolders")
    : can("runUnitAction") && source.serverId !== null && has("server", "files.list");
  if (!able) return null;
  const show = () => {
    if (source.nas && nasRoot(start) === null) toast(t("files.needNas"));
    else if (source.nas && !login?.login) toast(t("files.needLogin"));
    else setOpen(true);
  };
  const file = mode === "file";
  return (
    <>
      <Button
        small
        title={
          server
            ? t(file ? "files.title.file" : "files.title.folder", { name: server })
            : t(file ? "files.file" : "files.folder")
        }
        onClick={show}
      >
        {t("stor.browse")}
      </Button>
      {open && <ServerFiles {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
