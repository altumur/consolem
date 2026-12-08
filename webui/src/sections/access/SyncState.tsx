import { useEffect, useRef } from "react";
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
import { catalogOf, groupOf } from "./model";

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
  const { formatRelativeTime } = useIntl();
  return (at: string | null) => {
    if (!at) return t("access.never");
    const minutes = Math.round((Date.parse(at) - Date.now()) / 60_000);
    if (minutes > -60) return formatRelativeTime(Math.min(0, minutes), "minute", { numeric: "auto" });
    if (minutes > -24 * 60) return formatRelativeTime(Math.round(minutes / 60), "hour");
    return formatRelativeTime(Math.round(minutes / 1440), "day");
  };
}

/** Запуск синхронизации: каталога целиком или одной группы. */
export function useSync(catalogId: string, groupId: string | null = null) {
  const t = useT();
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
  const group = groupOf(server, groupId ?? "");
  const name = group?.name ?? catalogOf(server, catalogId)?.name ?? "";
  const status = group ? group.source?.status : catalogOf(server, catalogId)?.status;
  const started = useRef<"asked" | "run" | null>(null);
  // Итог приходит изменением прав: сначала «идёт», потом конец
  useEffect(() => {
    if (status === "run" && started.current) started.current = "run";
    else if (started.current === "run") {
      started.current = null;
      if (status === "ok") toast(t("access.syncDone", { name }));
    }
  }, [status, name, t]);
  const start = () => {
    started.current = "asked";
    run.mutate();
  };
  return { can: can("syncCatalog") && known, busy: run.isPending, run: start };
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
