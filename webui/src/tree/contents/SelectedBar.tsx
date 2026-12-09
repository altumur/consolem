import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { nodePlace } from "../../core/nav/usualTab";
import { Button } from "../../ui/Button";
import { FolderDialog, type FolderTask } from "../FolderDialog";
import { showSelection } from "../selection";
import type { Item } from "./items";

interface Props {
  selected: readonly Item[];
  /** units — просто список: из папки убирать нечего */
  of: "folder" | "domain" | "nofolder" | "units";
  onRemove?: (items: readonly Item[]) => void;
}
/** Что сделать с выбранным. */
export function SelectedBar({ selected, of, onRemove }: Props) {
  const [task, setTask] = useState<FolderTask | null>(null);
  const t = useT();
  const { can } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const one = selected.length === 1 ? selected[0] : undefined;
  const devices = selected.filter((i) => !i.folder);
  const ids = devices.map((i) => i.node.id);
  const here = devices.filter((i) => i.at !== null);
  const why = selected.length ? t("contents.onlyDevices") : t("contents.pickDevice");
  const many = (text: string, n: number) => (n ? `${text} (${n})` : text);
  return (
    <div className="fl-bar" id="flBar">
      <span className="fl-bar-n">
        {selected.length ? t("contents.selected", { n: selected.length }) : t("contents.noneSelected")}
      </span>
      <Button
        small
        disabled={!one}
        title={one ? undefined : t("contents.pickOne")}
        onClick={() => one && go(nodePlace(place, one.node.id), { link: true })}
      >
        {t("tree.menu.open")}
      </Button>
      {can("createOperation") && (
        <>
          {of !== "nofolder" && (
            <Button
              small
              disabled={!ids.length}
              title={ids.length ? undefined : why}
              onClick={() => setTask({ ids, how: "move" })}
            >
              {many(t("contents.move"), ids.length)}
            </Button>
          )}
          <Button
            small
            disabled={!ids.length}
            title={ids.length ? undefined : why}
            onClick={() => setTask({ ids, how: of === "nofolder" ? "put" : "add" })}
          >
            {many(t(of === "nofolder" ? "contents.put" : "contents.addMore"), ids.length)}
          </Button>
          {onRemove && of !== "nofolder" && (
            <Button
              small
              disabled={!here.length}
              title={here.length ? t("contents.stays") : why}
              onClick={() => onRemove(here)}
            >
              {many(t("contents.remove"), here.length)}
            </Button>
          )}
          {of !== "units" && devices.length > 1 && (
            <Button small onClick={showSelection}>
              {t("contents.edit")}
            </Button>
          )}
        </>
      )}
      {task && <FolderDialog task={task} onClose={() => setTask(null)} />}
    </div>
  );
}
