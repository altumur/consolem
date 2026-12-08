import { useNav } from "../core/nav/nav";
import { AddDialog } from "../form/AddDialog";
import { lazyPart } from "../ui/lazyPart";
import { ClearFolder } from "./ClearFolder";
import { FolderDialog } from "./FolderDialog";
import { RemoveDialog } from "./RemoveDialog";
import { openTask, useTasks } from "./unitTasks";

const NewArchive = lazyPart(async () => (await import("../form/storage/newArchive/NewArchive")).NewArchive);

/** Окна меню объекта: одни для дерева и карточки. */
export function UnitDialogs() {
  const task = useTasks((s) => s.task);
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const close = () => openTask(null);
  switch (task?.do) {
    case "remove":
      return <RemoveDialog ids={task.ids} onClose={close} />;
    case "folder":
      return <FolderDialog task={task.task} onClose={close} />;
    case "archive":
      return <NewArchive place={task.place} onClose={close} />;
    case "clear":
      return <ClearFolder {...task.folder} onClose={close} />;
    case "add":
      return (
        <AddDialog
          parent={task.parent}
          {...(task.kinds && { kinds: task.kinds })}
          onClose={close}
          onCreated={({ uid }) => go({ ...place, app: "hw", node: uid, tab: "gen" }, { link: true })}
        />
      );
    case undefined:
      return null;
  }
}
