import { useNav } from "../core/nav/nav";
import { AddDialog } from "../form/AddDialog";
import { AddPlugin } from "../form/AddPlugin";
import { VolumeDialog } from "../form/storage/VolumeDialog";
import { CameraDialog } from "./CameraDialog";
import { ClearFolder } from "./ClearFolder";
import { FolderDialog } from "./FolderDialog";
import { RemoveDialog } from "./RemoveDialog";
import { AcceptAll } from "./servers/AcceptAll";
import { openTask, useTasks } from "./unitTasks";

/** Окна меню объекта: одни для дерева и карточки. */
export function UnitDialogs() {
  const task = useTasks((s) => s.task);
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const close = () => openTask(null);
  const open = (uid: string) => go({ ...place, app: "hw", node: uid, tab: "gen" }, { link: true });
  switch (task?.do) {
    case "remove":
      return <RemoveDialog ids={task.ids} onClose={close} />;
    case "folder":
      return <FolderDialog task={task.task} onClose={close} />;
    case "camera":
      return <CameraDialog unit={task.unit} onClose={close} />;
    case "clear":
      return <ClearFolder {...task.folder} onClose={close} />;
    case "accept":
      return <AcceptAll key={task.at} domainId={task.domainId} />;
    case "add":
      return (
        <AddDialog
          parent={task.parent}
          {...(task.kinds && { kinds: task.kinds })}
          onClose={close}
          onCreated={({ uid }) => open(uid)}
        />
      );
    case "plugin":
      return <AddPlugin at={task.at} onClose={close} onCreated={({ uid }) => open(uid)} />;
    case "volume":
      return <VolumeDialog archive={task.archive} onClose={close} />;
    case undefined:
      return null;
  }
}
