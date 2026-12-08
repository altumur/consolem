import { openDialog, useView } from "../view";
import { CheckDialog } from "./CheckDialog";
import { DeleteDialog } from "./DeleteDialog";
import { MuteDialog } from "./MuteDialog";
import { NewDialog, NewDock } from "./NewDialog";
import { StateDialog } from "./StateDialog";
import { TurnOnDialog } from "./TurnOnDialog";

/** Окна раздела: их открывают список слева и карточка правила. */
export function RuleDialogs() {
  const dialog = useView((s) => s.dialog);
  const close = () => openDialog(null);
  switch (dialog?.type) {
    case "new":
      return <NewDialog />;
    case "check":
      return <CheckDialog onClose={close} />;
    case "mute":
      return <MuteDialog ids={dialog.ids} onClose={close} />;
    case "delete":
      return <DeleteDialog ids={dialog.ids} onClose={close} />;
    case "turnOn":
      return <TurnOnDialog id={dialog.id} onClose={close} />;
    case "state":
      return <StateDialog ids={dialog.ids} mode={dialog.mode} onClose={close} />;
    case undefined:
      return <NewDock />;
  }
}
