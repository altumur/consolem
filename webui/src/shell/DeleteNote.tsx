import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { cancelDelete, usePending } from "../core/deletion/deletion";
import { useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { Button } from "../ui/Button";
import { toast } from "../ui/toasts";

/** Открытый объект ждёт удаления: менять его нельзя, передумать можно. */
export function DeleteNote({ uid }: { uid: string }) {
  const t = useT();
  const pending = usePending(uid);
  const edits = useDrafts((s) => (s.drafts[uid]?.edits.length ?? 0) + (s.steps[uid]?.length ?? 0));
  if (!pending) return null;
  return (
    <div className="nt bk-warn pend-del-note" role="status">
      <span>
        <FormattedMessage
          id={pending.paused ? "delete.cardNotePaused" : "delete.cardNote"}
          values={{ n: Math.ceil(pending.leftMs / 1000), b: (x: ReactNode) => <b>{x}</b> }}
        />
        {edits > 0 && ` ${t("delete.drafts", { n: edits })}.`}
      </span>
      <Button
        small
        onClick={() => {
          cancelDelete(pending.key);
          toast(t("delete.cancelled"));
        }}
      >
        {t("delete.undo")}
      </Button>
    </div>
  );
}
