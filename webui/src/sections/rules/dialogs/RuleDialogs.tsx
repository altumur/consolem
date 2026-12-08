import { useEffect } from "react";
import { useStore } from "zustand";
import { newRule, seedTemplate } from "../../../core/nav/newRule";
import { openDialog, useView, view } from "../view";
import { CheckDialog } from "./CheckDialog";
import { DeleteDialog } from "./DeleteDialog";
import { MuteDialog } from "./MuteDialog";
import { NewDialog, NewDock } from "./NewDialog";
import { StateDialog } from "./StateDialog";
import { TurnOnDialog } from "./TurnOnDialog";

/** Окна раздела: их открывают список слева и карточка правила. */
export function RuleDialogs() {
  const dialog = useView((s) => s.dialog);
  const seed = useStore(newRule, (s) => s.seed);
  // Из карточки объекта пришли за новым правилом
  useEffect(() => {
    if (!seed) return;
    const template = seedTemplate(seed);
    view.setState({
      newRule: { step: template ? "template" : "start", start: seed.start, template, q: "", seed },
    });
    newRule.setState({ seed: null });
    openDialog({ type: "new" });
  }, [seed]);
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
