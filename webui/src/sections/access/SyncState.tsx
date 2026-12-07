import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { syncCatalog } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { ACCESS } from "./data";
import { useAccess } from "./AccessProvider";
import { catalogOf } from "./model";

interface Props {
  status: string;
  at: string | null;
  message?: string;
}
/** Состояние синхронизации каталога или его группы. */
export function SyncState({ status, at, message }: Props) {
  const t = useT();
  const ago = useSyncAgo();
  const text =
    status === "run"
      ? t("access.syncRunning")
      : status === "err"
        ? t("access.syncError")
        : status === "ok"
          ? ago(at)
          : t("access.syncNever");
  return (
    <span className={`acc-sync ${status}`} title={message}>
      {text}
    </span>
  );
}
export function useSyncAgo() {
  const t = useT();
  const { formatDate } = useIntl();
  return (at: string | null) => (at ? formatDate(at, { dateStyle: "short", timeStyle: "short" }) : t("access.never"));
}

/** Запуск синхронизации: каталога целиком или одной группы. */
export function useSync(catalogId: string, groupId: string | null = null) {
  const problemText = useProblemText();
  const client = useQueryClient();
  const { can } = useSystem();
  const { server } = useAccess();
  const run = useMutation({
    mutationFn: () => syncCatalog(catalogId, { groupId }),
    onError: (e) => toast(problemText(e)),
    onSettled: () => client.invalidateQueries({ queryKey: ACCESS }),
  });
  // Каталога из черновика на сервере ещё нет
  const known = !!catalogOf(server, catalogId) && (!groupId || server.groups.some((g) => g.id === groupId));
  return { can: can("syncCatalog") && known, busy: run.isPending, run: () => run.mutate() };
}
export function SyncButton({ catalogId, groupId, status }: { catalogId: string; groupId?: string; status: string }) {
  const t = useT();
  const sync = useSync(catalogId, groupId);
  if (!sync.can) return null;
  return (
    <Button small busy={sync.busy} disabled={status === "run"} onClick={sync.run}>
      {t("access.syncNow")}
    </Button>
  );
}
