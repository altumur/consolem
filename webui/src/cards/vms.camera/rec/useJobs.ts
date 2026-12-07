import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "../../../core/api/problem";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { toast } from "../../../ui/toasts";

export const watchesKey = (uid: string) => ["archiveWatches", uid];
export const scansKey = (uid: string) => ["archiveScans", uid];

/** Запрос к обходам или сканам; после него список читается заново. true — удалось. */
export function useJobRequest(key: string[]) {
  const t = useT();
  const problemText = useProblemText();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    try {
      await work();
      return true;
    } catch (e) {
      toast(e instanceof ApiError && e.status === 403 ? t("rec.job.denied") : problemText(e));
      return false;
    } finally {
      setBusy(false);
      void client.invalidateQueries({ queryKey: key });
    }
  };
  return { busy, run };
}
