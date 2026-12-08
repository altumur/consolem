import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Confirm } from "../../ui/Confirm";
import { Dock } from "../../ui/Dock";
import { useNames } from "../RefField";
import { useAcsKinds } from "./acsKinds";
import { AddAcs } from "./AddAcs";
import { AddService } from "./AddService";
import { useServiceKinds } from "./kinds";
import { dropObject, flashedObject, keepObject, resumeObject, startObject, useObjectWizard } from "./wizard";

/** Мастер службы или единицы СКУД: окно, свёрнутый черновик и вопросы о нём. */
export function ObjectWizard() {
  const t = useT();
  const { open, draft, flash, asked } = useObjectWizard();
  const service = useServiceKinds();
  const acs = useAcsKinds();
  const [dropping, setDropping] = useState(false);
  // Объекта, от которого начали, больше нет — продолжать негде
  const alive = useNames(draft ? [draft.from] : []).has(draft?.from ?? "");
  if (!draft) return null;
  const { kind, step, what } = draft;
  const label = (what === "service" ? service : acs).label(kind);
  const cancel = () => (kind ? setDropping(true) : dropObject());
  const Window = what === "service" ? AddService : AddAcs;
  const where = t("det.wz.dockStep", { n: step === "what" ? 1 : 2, total: 2, step: t(`svc.step.${step}`) });
  return (
    <>
      {open && <Window draft={draft} onCancel={cancel} />}
      {!open && alive && kind && (
        <Dock
          title={t("svc.dock")}
          note={[where, label].join(" · ")}
          resume={t("det.wz.continue")}
          drop={t("wizard.dropAction")}
          flash={flash}
          onFlashed={flashedObject}
          onResume={resumeObject}
          onDrop={cancel}
        />
      )}
      {dropping && (
        <Confirm
          title={t("wizard.drop")}
          action={t("wizard.dropAction")}
          cancel={t("access.wz.stay")}
          onConfirm={() => {
            setDropping(false);
            dropObject();
          }}
          onClose={() => setDropping(false)}
        >
          {t("svc.lost")}
        </Confirm>
      )}
      {asked && (
        <Confirm
          title={t("det.wz.unfinished")}
          action={t("det.wz.restart")}
          cancel={t("access.wz.leave")}
          warn={t("access.wz.replace")}
          onConfirm={() => startObject(asked)}
          onClose={keepObject}
        >
          {`${t("svc.dock")}: ${label}`}
        </Confirm>
      )}
    </>
  );
}
