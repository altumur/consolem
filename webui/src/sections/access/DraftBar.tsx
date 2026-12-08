import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { toast } from "../../ui/toasts";
import { dropAccessDraft } from "./draftStore";
import { PlanDialog } from "./PlanDialog";
import { usePlan } from "./usePlan";

/** Черновик: сколько изменений, «Сбросить», «Применить…». */
export function DraftBar() {
  const t = useT();
  const n = usePlan().length;
  const [open, setOpen] = useState<"plan" | "reset" | null>(null);
  const close = () => setOpen(null);
  return (
    <div className="hdacts">
      <span className="acc-dirty">{t("access.draft", { n })}</span>
      <Button small onClick={() => setOpen("reset")}>
        {t("common.reset")}
      </Button>
      <Button small primary onClick={() => setOpen("plan")}>
        {t("access.apply")}
      </Button>
      {open === "plan" && <PlanDialog onClose={close} />}
      {open === "reset" && (
        <Confirm
          title={t("access.resetAsk")}
          action={t("common.reset")}
          onClose={close}
          onConfirm={() => {
            dropAccessDraft();
            toast(t("access.resetDone"));
          }}
        >
          {t("access.resetNote", { n })}
        </Confirm>
      )}
    </div>
  );
}
