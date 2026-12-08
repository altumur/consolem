import { useT } from "../../core/i18n/I18n";
import { isNet } from "./paths";
import type { useFolder } from "./readFolder";
import { useBytes } from "./useBytes";

interface Props {
  read: ReturnType<typeof useFolder>;
  count: number;
  at: string;
  note: boolean;
}
/** Под списком: сколько показано и сколько места свободно. */
export function FolderSummary({ read, count, at, note }: Props) {
  const t = useT();
  const bytes = useBytes();
  const top = read.data?.pages[0];
  if (!top || read.error) return null;
  const total = top.total ?? (read.hasNextPage ? null : count);
  const { freeBytes, capacityBytes } = top.space ?? {};
  const disk = /^[A-Za-z]:/.exec(at)?.[0];
  const space = freeBytes !== undefined &&
    capacityBytes !== undefined && { free: bytes(freeBytes), size: bytes(capacityBytes) };
  return (
    <>
      <div className="sub sp-sum">
        {[
          note && t("files.stale"),
          total === null ? t("files.shownMore", { n: count }) : t("files.shown", { n: count, total }),
        ]
          .filter(Boolean)
          .join(" ")}
      </div>
      <div className="sub sp-space">
        {space &&
          (isNet(at)
            ? t("files.space.net", space)
            : disk
              ? t("files.space.disk", { ...space, disk })
              : t("files.space", space))}
      </div>
    </>
  );
}
