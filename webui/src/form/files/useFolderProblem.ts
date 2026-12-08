import { ApiError } from "../../core/api/problem";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";

const REASONS = {
  format: "stor.folder.why.format",
  notFound: "stor.folder.why.notFound",
  notFolder: "stor.folder.why.notFolder",
  denied: "stor.folder.why.denied",
} as const;

/** Почему папка не открылась. */
export function useFolderProblem(server: string | undefined) {
  const t = useT();
  const problemText = useProblemText();
  return (error: unknown, path: string) => {
    const { code, params } = (error instanceof ApiError && error.problem) || { code: "", params: undefined };
    const reason = String(params?.["reason"]);
    if (code === "VALIDATION_FAILED" && reason in REASONS) return t(REASONS[reason as keyof typeof REASONS], { path });
    if (code === "CONNECTION_FAILED") return t(reason === "auth" ? "stor.folder.why.auth" : "stor.folder.why.net");
    if (code === "SERVER_OFFLINE" || code === "DEVICE_OFFLINE")
      return server ? t("files.offline", { name: server }) : t("files.offline.any");
    return problemText(error);
  };
}
