import { ApiError } from "../../../core/api/problem";
import { useT } from "../../../core/i18n/I18n";
import { useNames } from "../../../form/RefField";
import { useProblemText } from "../../../core/i18n/useProblemText";

/** Отказ активации словами. */
export function useErrorText(error: unknown): string {
  const t = useT();
  const problem = useProblemText();
  const { code, field, params } = (error instanceof ApiError && error.problem) || {};
  const server = typeof params?.["targetId"] === "string" ? params["targetId"] : "";
  const name = useNames(server ? [server] : []).get(server);
  if (!error) return "";
  if (params?.["reason"] === "unknownSerial") return t("lic.err.unknownSerial");
  if (code === "IDENTIFIER_TAKEN") return t(field === "fileId" ? "lic.err.fileTaken" : "lic.err.serialTaken");
  if (code === "FILE_EXPIRED") return t("lic.err.fileExpired");
  if (code === "SERVER_OFFLINE" && field === "domainId")
    return name ? t("lic.err.namedOffline", { name }) : t("lic.err.serverOffline");
  return problem(error);
}
