import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { unitQuery } from "../../core/units/queries";
import { Icon } from "../../ui/Icon";
import { Marked } from "../../ui/Marked";
import { useNames } from "../RefField";
import type { FileItem } from "./readFolder";
import { useBytes } from "./useBytes";

interface Props {
  item: FileItem;
  q: string;
  on: boolean;
  disabled: boolean;
  serverId: string | null;
  onPick: () => void;
  onOpen: () => void;
}
/** Диск, папка или файл. Щелчок выбирает, двойной — открывает. */
export function FileRow({ item, q, on, disabled, serverId, onPick, onOpen }: Props) {
  const t = useT();
  const intl = useIntl();
  const bytes = useBytes();
  const drive = item.type === "drive";
  const disk = useDisk(drive ? serverId : null, item.name);
  const when = (at: string) =>
    `${intl.formatDate(at, { day: "2-digit", month: "2-digit", year: "numeric" })} ${intl.formatTime(at, { hour: "2-digit", minute: "2-digit" })}`;
  return (
    <button
      type="button"
      role="option"
      aria-selected={on}
      className={["sp-row", on && "on", drive && "sp-drv"].filter(Boolean).join(" ")}
      disabled={disabled}
      onClick={onPick}
      onDoubleClick={onOpen}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        onOpen();
      }}
    >
      <span className="sp-nm">
        <Icon name={item.type === "drive" ? "hard-drive" : item.type} />
        <span title={item.path}>
          <Marked text={item.name} q={q} />
        </span>
        {item.archiveId !== undefined && <ArchiveTag uid={item.archiveId} />}
        {disk?.system && <span className="tag">{t("stor.disk.system")}</span>}
      </span>
      {drive ? (
        <span className="sp-free">
          {item.freeBytes !== undefined &&
            t("stor.folder.free", { free: bytes(item.freeBytes), size: bytes(item.sizeBytes ?? disk?.sizeBytes ?? 0) })}
        </span>
      ) : (
        <>
          <span className="sp-sz">{item.type === "file" && item.sizeBytes !== undefined && bytes(item.sizeBytes)}</span>
          <span className="sp-dt">{item.modifiedAt && when(item.modifiedAt)}</span>
        </>
      )}
    </button>
  );
}

function ArchiveTag({ uid }: { uid: string }) {
  const t = useT();
  const name = useNames([uid]).get(uid);
  return (
    <span className="tag" title={t("files.archive")}>
      {name ?? t("files.otherArchive")}
    </span>
  );
}

interface Disk {
  disk: string;
  sizeBytes?: number;
  system?: boolean;
}
function useDisk(serverId: string | null, name: string): Disk | undefined {
  const { data } = useQuery({ ...unitQuery(serverId ?? ""), enabled: serverId !== null });
  const disks = data?.status?.observed?.["disks"];
  if (!Array.isArray(disks)) return undefined;
  return (disks as Disk[]).find((d) => name.toUpperCase().startsWith(d.disk.toUpperCase()));
}
