import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { ServerFiles, type FilesProps } from "./ServerFiles";

type Props = Pick<FilesProps, "start" | "login" | "onPick"> & { mode?: FilesProps["mode"] };

/** «Обзор…» папки или файла, у которых нет своего сервера: чьи папки показать, выбирают в окне. */
export function BrowseAnyServer(props: Props) {
  const t = useT();
  const { kinds, can } = useSystem();
  const [open, setOpen] = useState(false);
  if (!can("runUnitAction") || !kinds.get("server")?.actions?.some((a) => a.id === "files.list")) return null;
  return (
    <>
      <Button small title={t(props.mode === "file" ? "files.file" : "files.folder")} onClick={() => setOpen(true)}>
        {t("stor.browse")}
      </Button>
      {open && <AskServer {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function AskServer({ start, mode = "folder", onClose, ...props }: Props & { onClose: () => void }) {
  const t = useT();
  const id = useId();
  const servers =
    useQuery(unitsQuery({ implements: "vms.server/1" })).data?.filter((s) => s.properties["allocated"] !== false) ?? [];
  const offline = (s: (typeof servers)[number]) => s.status?.link === "offline";
  const [chosen, setChosen] = useState<string | null>(null);
  const server = chosen ?? (servers.find((s) => !offline(s)) ?? servers[0])?.uid;
  if (server === undefined) return null;
  return (
    <ServerFiles
      {...props}
      key={server}
      mode={mode}
      allowNew={mode === "folder"}
      source={{ serverId: server }}
      start={chosen === null ? start : ""}
      onClose={onClose}
      head={
        <div className="sp-srv">
          <label htmlFor={id}>{t("access.server")}</label>
          <select id={id} value={server} onChange={(e) => setChosen(e.target.value)}>
            {servers.map((s) => (
              <option key={s.uid} value={s.uid}>
                {offline(s) ? t("files.serverOffline", { name: s.name }) : s.name}
              </option>
            ))}
          </select>
          <div className="bk-hint">{t("files.ofServer")}</div>
        </div>
      }
    />
  );
}
