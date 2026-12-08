import { useQuery } from "@tanstack/react-query";
import { listUnits } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitQuery } from "../../core/units/queries";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";

/** «Все камеры папки»: папка — та, что открыта в «Оборудовании». */
export function FolderCameras({ onAdd }: { onAdd: (uids: string[]) => void }) {
  const t = useT();
  const system = useSystem();
  const problem = useProblemText();
  const opened = useNav(({ steps, pos }) => steps.slice(0, pos + 1).findLast((s) => s.place.app === "hw")?.place.node);
  const { data: folder } = useQuery({ ...unitQuery(opened ?? ""), enabled: opened !== undefined });
  if (!folder || !isOf(system, folder.kind, "core.folder/1")) return null;
  const add = async () => {
    try {
      const { items } = await listUnits({ folderId: folder.uid, limit: system.limits.pageMax });
      onAdd(items.filter((u) => isOf(system, u.kind, "vms.camera/1")).map((u) => u.uid));
    } catch (e) {
      toast(problem(e));
    }
  };
  return (
    <Button small onClick={() => void add()}>
      {t("exp.folderCameras", { x: folder.name })}
    </Button>
  );
}
