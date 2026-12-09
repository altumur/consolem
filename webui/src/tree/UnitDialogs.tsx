import { useNav } from "../core/nav/nav";
import { useSystem } from "../core/kinds/SystemProvider";
import { AddDialog } from "../form/AddDialog";
import { AddService } from "../form/service/AddService";
import { serverDetectors } from "../form/service/kinds";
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
  const system = useSystem();
  const close = () => openTask(null);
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
    case "toServer":
      return <AddService server={task.server} kinds={serverDetectors(system)} onClose={close} />;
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
