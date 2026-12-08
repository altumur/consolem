import { useState } from "react";
import { useDomains } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useNav } from "../../../core/nav/nav";
import { Confirm } from "../../../ui/Confirm";
import { Dock } from "../../../ui/Dock";
import { toast } from "../../../ui/toasts";
import {
  dropWizard,
  hasWork,
  hideWizard,
  isStale,
  keyWizard,
  resumeWizard,
  useKeyWizard,
  type KeyDraft,
} from "./draft";
import { useLicenses } from "./useLicenses";
import { useWords } from "./useWords";
import { STEPS, Wizard } from "./Wizard";

/** Начатый мастер ключа: окно или строка внизу любого раздела. */
export function WizardHost() {
  const { draft } = useKeyWizard();
  return draft && <Started draft={draft} />;
}

function Started({ draft }: { draft: KeyDraft }) {
  const t = useT();
  const { open, flash } = useKeyWizard();
  const go = useNav((s) => s.go);
  const { data: keys, dataUpdatedAt } = useLicenses();
  const domains = useDomains().data;
  const words = useWords(dataUpdatedAt);
  const [asking, setAsking] = useState(false);
  if (!keys || !domains) return null;
  const work = hasWork(draft, keys);
  const drop = () => (work ? setAsking(true) : dropWizard());
  const resume = () => {
    if (isStale(draft, keys)) {
      dropWizard();
      toast(t("lic.wz.gone"));
      return;
    }
    go({ app: "sys", option: "lic" });
    resumeWizard();
  };
  const serial = keys.find((k) => k.id === draft.keyId)?.serial ?? t("lic.wz.newShort");
  const step = STEPS[draft.step] ?? "key";
  return (
    <>
      {open ? (
        <Wizard
          draft={draft}
          keys={keys}
          domains={domains}
          words={words}
          onCancel={drop}
          onClose={work ? hideWizard : dropWizard}
        />
      ) : (
        work && (
          <Dock
            title={t("lic.wz.dock")}
            note={`${t("lic.wz.dockStep", { n: draft.step + 1, total: STEPS.length, step: t(`lic.wz.step.${step}`) })} · ${serial}`}
            resume={t("lic.wz.resume")}
            drop={t("lic.wz.drop")}
            flash={flash}
            onFlashed={() => keyWizard.setState({ flash: false })}
            onResume={resume}
            onDrop={drop}
          />
        )
      )}
      {asking && (
        <Confirm
          title={t("lic.wz.cancelTitle")}
          action={t("lic.wz.drop")}
          cancel={t("lic.wz.stay")}
          onConfirm={dropWizard}
          onClose={() => setAsking(false)}
        >
          {t("lic.wz.cancelText")}
        </Confirm>
      )}
    </>
  );
}
