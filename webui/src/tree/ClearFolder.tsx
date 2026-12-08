import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { useT } from "../core/i18n/I18n";
import { unitsQuery } from "../core/units/lists";
import { Confirm } from "../ui/Confirm";
import { toast } from "../ui/toasts";
import { useFolderMove } from "./FolderDialog";

/** «Убрать все объекты»: папка хранит ссылки, сами объекты остаются. */
export function ClearFolder({ uid, onClose }: { uid: string; onClose: () => void }) {
  const t = useT();
  const move = useFolderMove();
  const { data } = useQuery(unitsQuery({ folderId: uid }));
  const own = data?.filter((u) => u.folders?.includes(uid));
  const empty = own?.length === 0;
  const tellEmpty = useEffectEvent(() => {
    toast(t("folder.clear.none"));
    onClose();
  });
  useEffect(() => {
    if (empty) tellEmpty();
  }, [empty]);
  if (!own?.length) return null;
  return (
    <Confirm
      title={t("folder.clear.title")}
      action={t("folder.clear.do")}
      count={own.length}
      onClose={onClose}
      onConfirm={() => void move({ ids: own.map((u) => u.uid), how: "remove" }, uid)}
    >
      <p>{t("folder.clear.what", { n: own.length })}</p>
      <p className="sub">{t("folder.clear.stay")}</p>
    </Confirm>
  );
}
